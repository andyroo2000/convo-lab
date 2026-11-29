import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import usePracticeEvents from '../usePracticeEvents';

class TestStream {
  static opened: TestStream[] = [];

  close = vi.fn();

  onmessage?: (event: { data: string }) => void;

  onerror?: () => void;

  constructor(readonly url: string) {
    TestStream.opened.push(this);
  }
}

function setup() {
  vi.useFakeTimers();
  TestStream.opened = [];
  vi.stubGlobal('EventSource', TestStream);
  const client = new QueryClient();
  client.setQueryData(['journal-practice', 'owner', 'session'], { version: 4, busy: true });
  const refresh = vi.spyOn(client, 'invalidateQueries').mockResolvedValue();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = renderHook(
    ({ version }: { version?: number }) => usePracticeEvents('owner', 'session', version),
    {
      initialProps: { version: 4 } as { version?: number },
      wrapper,
    }
  );
  return { view, refresh, client, stream: TestStream.opened[0] };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('waits for an event and immediately reconciles the session, closing when the turn finishes', async () => {
  const { view, refresh, stream } = setup();
  expect(stream.url).toBe('/api/journal/practice/session/events?version=4');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(refresh).not.toHaveBeenCalled();
  await act(async () => stream.onmessage?.({ data: 'changed' }));
  expect(refresh).toHaveBeenCalledOnce();
  expect(stream.close).toHaveBeenCalled();
  view.rerender({ version: undefined });
  expect(TestStream.opened.at(-1)?.close).toHaveBeenCalled();
});

it('reconciles and reconnects after an interrupted stream, and cancels pending recovery on unmount', async () => {
  const { view, refresh, stream } = setup();
  act(() => stream.onerror?.());
  await act(() => vi.advanceTimersByTimeAsync(4000));
  expect(refresh).toHaveBeenCalledOnce();
  expect(TestStream.opened).toHaveLength(2);
  act(() => TestStream.opened[1].onmessage?.({ data: 'retry' }));
  view.unmount();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(refresh).toHaveBeenCalledOnce();
});

it('renews a quiet stream without fetching the unchanged session', () => {
  const { stream, refresh } = setup();
  act(() => stream.onmessage?.({ data: 'timeout' }));
  expect(stream.close).toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(TestStream.opened).toHaveLength(2);
});

it.each([
  { version: 4, busy: false },
  { version: 5, busy: true },
])('does not reopen the old stream after the session fetch returns %j', async (session) => {
  const { client, stream, refresh } = setup();
  let complete: () => void = () => {};
  refresh.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        complete = resolve;
      })
  );
  act(() => stream.onmessage?.({ data: 'changed' }));
  expect(TestStream.opened).toHaveLength(1);
  await act(async () => {
    client.setQueryData(['journal-practice', 'owner', 'session'], session);
    complete();
  });
  expect(TestStream.opened).toHaveLength(1);
});
