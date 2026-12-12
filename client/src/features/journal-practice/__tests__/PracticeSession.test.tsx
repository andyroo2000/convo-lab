import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import usePracticeSession from '../usePracticeSession';
import { getPractice, sendPractice } from '../practiceApi';
import type { PracticeSession } from '../types';

vi.mock('../practiceApi', () => ({
  getPractice: vi.fn(),
  sendPractice: vi.fn(),
  retryPractice: vi.fn(),
}));
const session: PracticeSession = {
  id: 'session',
  entryId: 'entry',
  analysisId: 'analysis',
  replyRevision: 0,
  version: 4,
  busy: false,
  error: null,
  pendingText: null,
  state: {
    phase: 'exercise',
    topics: [],
    topicsReady: true,
    topicIds: [],
    topicIndex: 0,
    lesson: null,
    turns: [],
  },
};
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  vi.mocked(getPractice).mockResolvedValue(session);
});
it('persists an uncertain request and retries the same ID and exact answer after remount', async () => {
  vi.mocked(sendPractice)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue({ ...session, version: 5 });
  const view = renderHook(() => usePracticeSession('owner', 'session'), { wrapper });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  await act(() => view.result.current.send('answer', { text: '答え。\n' }));
  const request = vi.mocked(sendPractice).mock.calls[0][1];
  expect(view.result.current.interrupted).toBe(true);
  view.unmount();
  const utils = renderHook(() => usePracticeSession('owner', 'session'), { wrapper });
  await waitFor(() => expect(utils.result.current.loading).toBe(false));
  expect(utils.result.current.interrupted).toBe(true);
  act(() => utils.result.current.retry());
  // Starting a retry also clears "interrupted". Wait for the server's actual revision.
  await waitFor(() => expect(utils.result.current.session?.version).toBe(5));
  expect(utils.result.current.interrupted).toBe(false);
  expect(utils.result.current.busy).toBe(false);
  expect(sendPractice).toHaveBeenCalledTimes(2);
  expect(sendPractice).toHaveBeenLastCalledWith('session', request);
  expect(request.text).toBe('答え。\n');
});

it('does not call an active submission interrupted or permit a duplicate send', async () => {
  let finish!: (value: PracticeSession) => void;
  vi.mocked(sendPractice).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const view = renderHook(() => usePracticeSession('owner', 'session'), { wrapper });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  let sending!: Promise<PracticeSession | null>;
  act(() => {
    sending = view.result.current.send('select', { topicIds: ['topic'] });
  });
  expect(view.result.current.busy).toBe(true);
  expect(view.result.current.interrupted).toBe(false);
  await act(() => view.result.current.send('select', { topicIds: ['topic'] }));
  expect(sendPractice).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish({ ...session, version: 5 });
    await sending;
  });
  expect(view.result.current.busy).toBe(false);
});

it('dismisses the local error on reload without discarding an interrupted request', async () => {
  vi.mocked(sendPractice).mockRejectedValueOnce(new Error('Offline'));
  const view = renderHook(() => usePracticeSession('owner', 'session'), { wrapper });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  await act(() => view.result.current.send('answer', { text: '答え' }));
  expect(view.result.current.error).toBe('Offline');
  await act(async () => {
    await view.result.current.refresh();
  });
  expect(view.result.current.error).toBeNull();
  expect(view.result.current.interrupted).toBe(true);
  expect(sendPractice).toHaveBeenCalledTimes(1);
});

it('clears only this session’s drafts when the server acknowledges a retried restart', async () => {
  const active = 'convolab:journal-practice:owner:session:';
  const drafts = [`${active}0:question-0:false`, `${active}2:teaching:true`];
  const others = [
    'convolab:journal-practice:bob:session:0:question-0:false',
    'convolab:journal-practice:owner:session2:0:question-0:false',
  ];
  [...drafts, ...others].forEach((key) => sessionStorage.setItem(key, 'old reply'));
  vi.mocked(getPractice).mockResolvedValue({
    ...session,
    state: { ...session.state, phase: 'complete' },
  });
  vi.mocked(sendPractice)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue({ ...session, version: 5, state: { ...session.state, phase: 'topics' } });
  const view = renderHook(() => usePracticeSession('owner', 'session'), { wrapper });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  await act(() => view.result.current.send('restart'));
  drafts.forEach((key) => expect(sessionStorage.getItem(key)).toBe('old reply'));
  act(() => view.result.current.retry());
  await waitFor(() => expect(view.result.current.session?.version).toBe(5));
  drafts.forEach((key) => expect(sessionStorage.getItem(key)).toBeNull());
  others.forEach((key) => expect(sessionStorage.getItem(key)).toBe('old reply'));
});
