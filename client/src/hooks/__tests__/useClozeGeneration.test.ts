import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useClozeGeneration from '../useClozeGeneration';
import {
  getClozeGeneration,
  startClozeGeneration,
  type ClozeGeneration,
} from '../../lib/clozeGenerationApi';
import { readClozeGeneration, storeClozeGeneration } from '../../lib/clozeGenerationStorage';

vi.mock('../../lib/clozeGenerationApi', async (original) => ({
  ...(await original<typeof import('../../lib/clozeGenerationApi')>()),
  getClozeGeneration: vi.fn(),
  startClozeGeneration: vi.fn(),
}));
const request = { id: '01m979h59sscdd5xmze0b24egd', expectedVersion: 4, kind: 'speech' as const };
const queued: ClozeGeneration = { ...request, contextId: 'context', status: 'queued', error: null };

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  vi.mocked(startClozeGeneration).mockImplementation(async (_target, context, input) => ({
    generation: { ...queued, ...input, contextId: context },
  }));
});
afterEach(() => vi.useRealTimers());

describe('Resumable context generation', () => {
  it('persists the identity before starting and retries it after a lost response', async () => {
    vi.mocked(startClozeGeneration).mockRejectedValueOnce(new Error('Lost response'));
    const { result } = renderHook(() => useClozeGeneration('target', 'context'));
    act(() => result.current.start(4, 'speech'));
    await waitFor(() => expect(result.current.error).toBe('Lost response'));
    const first = vi.mocked(startClozeGeneration).mock.calls[0];
    expect(readClozeGeneration('target', 'context')).toEqual(first[2]);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.generation?.status).toBe('queued'));
    expect(vi.mocked(startClozeGeneration).mock.calls[1]).toEqual(first);
  });

  it('resumes the saved identity on reopen and clears it only explicitly', async () => {
    storeClozeGeneration('target', 'context', request);
    vi.mocked(startClozeGeneration).mockResolvedValue({
      generation: { ...queued, status: 'ready' },
    });
    const { result } = renderHook(() => useClozeGeneration('target', 'context'));
    await waitFor(() => expect(result.current.generation?.status).toBe('ready'));
    expect(startClozeGeneration).toHaveBeenCalledWith('target', 'context', request);
    expect(readClozeGeneration('target', 'context')).toEqual(request);
    act(() => result.current.clear());
    expect(readClozeGeneration('target', 'context')).toBeNull();
  });

  it('polls pending work and stops when the result becomes stale', async () => {
    vi.useFakeTimers();
    storeClozeGeneration('target', 'context', request);
    vi.mocked(getClozeGeneration).mockResolvedValue({
      generation: { ...queued, status: 'stale' },
      context: {} as never,
    });
    const { result } = renderHook(() => useClozeGeneration('target', 'context'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(result.current.generation?.status).toBe('stale');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(getClozeGeneration).toHaveBeenCalledOnce();
  });

  it('does not start polling after its example has been unmounted', async () => {
    vi.useFakeTimers();
    let resolve!: (value: { generation: ClozeGeneration }) => void;
    vi.mocked(startClozeGeneration).mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    storeClozeGeneration('target', 'context', request);
    const { unmount } = renderHook(() => useClozeGeneration('target', 'context'));
    unmount();
    await act(async () => {
      resolve({ generation: queued });
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(getClozeGeneration).not.toHaveBeenCalled();
  });
});
