import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useClozeGeneration from '../useClozeGeneration';
import type { ClozeContext } from '../../lib/clozeContextApi';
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
const ready: ClozeGeneration = { ...queued, status: 'ready' };
const generated: ClozeContext = {
  targetId: 'target',
  id: 'context',
  editorVersion: 5,
  revision: 1,
  draft: { sentence: '行きます。', audio_asset_id: 'new-audio', audio_text: '行きます。' },
  published: null,
  disabledAt: null,
  removedAt: null,
};

function resumeCompleted() {
  storeClozeGeneration('target', 'context', request);
  vi.mocked(startClozeGeneration).mockResolvedValue({ generation: ready });
  return renderHook(() => useClozeGeneration('target', 'context'));
}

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
    vi.mocked(getClozeGeneration).mockResolvedValue({ generation: ready, context: generated });
    const { result } = resumeCompleted();
    await waitFor(() => expect(result.current.generation?.status).toBe('ready'));
    expect(startClozeGeneration).toHaveBeenCalledWith('target', 'context', request);
    expect(getClozeGeneration).toHaveBeenCalledWith('target', 'context', request.id);
    expect(result.current.readyContext).toEqual(generated);
    expect(readClozeGeneration('target', 'context')).toEqual(request);
    act(() => result.current.clear());
    expect(result.current.readyContext).toBeNull();
    expect(readClozeGeneration('target', 'context')).toBeNull();
  });

  it('reuses the ready poll response for generated readings', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useClozeGeneration('target', 'context'));
    act(() => result.current.start(4, 'reading'));
    const reading = {
      sentence: '行きます。',
      reading: '行[い]きます。',
      translation: 'I will go.',
    };
    const generation = { ...ready, ...result.current.request };
    vi.mocked(getClozeGeneration).mockResolvedValue({
      generation,
      context: { ...generated, draft: reading },
    });
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(result.current.readyContext?.draft).toEqual(reading);
    expect(getClozeGeneration).toHaveBeenCalledOnce();
  });

  it('can retry a lost GET without starting a new job', async () => {
    vi.mocked(getClozeGeneration)
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce({ generation: ready, context: generated });
    const { result } = resumeCompleted();
    await waitFor(() => expect(result.current.error).toBe('Offline'));
    expect(result.current.readyContext).toBeNull();
    expect(result.current.generation?.status).not.toBe('ready');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.readyContext).toEqual(generated));
    expect(result.current.error).toBeNull();
    expect(vi.mocked(startClozeGeneration).mock.calls[1]).toEqual(['target', 'context', request]);
  });

  it.each([
    ['a different context', { id: 'other' }],
    ['a different target', { targetId: 'other' }],
    ['a previous version', { editorVersion: 4 }],
    ['a later edit', { editorVersion: 6 }],
    ['a removed example', { removedAt: '2026-12-13' }],
    ['a missing draft', { draft: null }],
    ['a blank draft', { draft: { sentence: ' ' } }],
  ] as const)('ignores a ready result for %s', async (_label, overrides) => {
    vi.mocked(getClozeGeneration).mockResolvedValue({
      generation: ready,
      context: { ...generated, ...overrides },
    });
    const { result } = resumeCompleted();
    await waitFor(() => expect(result.current.generation?.status).toBe('stale'));
    expect(result.current.readyContext).toBeNull();
  });

  it('rejects a ready draft belonging to another job', async () => {
    vi.mocked(getClozeGeneration).mockResolvedValue({
      generation: { ...ready, id: 'different-job' },
      context: generated,
    });
    const { result } = resumeCompleted();
    await waitFor(() => expect(result.current.generation?.status).toBe('stale'));
    expect(result.current.readyContext).toBeNull();
  });

  it('ignores the ready draft if its request was cleared during the GET', async () => {
    let resolve!: (value: Awaited<ReturnType<typeof getClozeGeneration>>) => void;
    vi.mocked(getClozeGeneration).mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const { result } = resumeCompleted();
    await waitFor(() => expect(getClozeGeneration).toHaveBeenCalledOnce());
    act(() => result.current.clear());
    await act(async () => resolve({ generation: ready, context: generated }));
    expect(result.current.readyContext).toBeNull();
    expect(result.current.generation).toBeNull();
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
