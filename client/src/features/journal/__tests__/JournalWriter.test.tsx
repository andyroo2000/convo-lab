import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import JournalWriter from '../JournalWriter';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('keeps the second editor and outbox unmounted until the first tab releases its lock', async () => {
  let queue = Promise.resolve();
  const request = vi.fn(
    (_name: string, options: { signal: AbortSignal }, enter: () => Promise<void>) => {
      queue = queue.then(() => (options.signal.aborted ? undefined : enter()));
      return queue;
    }
  );
  vi.stubGlobal('navigator', { locks: { request } });
  const view = render(<JournalWriter ownerId="a">First writer</JournalWriter>);
  expect(await screen.findByText('First writer')).toBeInTheDocument();
  render(<JournalWriter ownerId="a">Second writer</JournalWriter>);
  expect(screen.queryByText('Second writer')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('another tab');
  expect(request.mock.calls.map(([name]) => name)).toEqual([
    'journal-writer:a',
    'journal-writer:a',
  ]);
  view.unmount();
  expect(await screen.findByText('Second writer')).toBeInTheDocument();
});

it('fails closed when lock access is denied', async () => {
  vi.stubGlobal('navigator', {
    locks: { request: vi.fn().mockRejectedValue(new Error('denied')) },
  });
  render(<JournalWriter ownerId="a">Private editor</JournalWriter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('protect your writing');
  expect(screen.queryByText('Private editor')).not.toBeInTheDocument();
});
