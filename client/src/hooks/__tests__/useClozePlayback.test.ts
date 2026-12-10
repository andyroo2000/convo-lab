import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JsonRequestError } from '../../lib/apiClient';
import useClozePlayback from '../useClozePlayback';
import { recordClozePlayback, type ClozePlayback } from '../../lib/clozePlaybackApi';
import { enqueueClozePlayback, pendingClozePlaybacks } from '../../lib/clozePlaybackStorage';

const account = vi.hoisted(() => ({ id: 1 }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: account.id } }) }));
vi.mock('../../lib/clozePlaybackApi', async (original) => ({
  ...(await original<typeof import('../../lib/clozePlaybackApi')>()),
  recordClozePlayback: vi.fn(),
}));
const acknowledgement = (event: ClozePlayback) => ({
  activityId: event.id,
  attemptId: event.attemptId,
  status: 'recorded' as const,
  invalidatedReviewIds: [],
});

beforeEach(() => {
  account.id = 1;
  localStorage.clear();
  vi.resetAllMocks();
  vi.mocked(recordClozePlayback).mockImplementation(async (event) => acknowledgement(event));
});

describe('Cloze playback outbox', () => {
  it('retains the same receipt after a lost response and remount', async () => {
    const view = renderHook(() => useClozePlayback());
    act(() => view.result.current.enqueue('target', 'attempt', 'answer'));
    const [event] = pendingClozePlaybacks('1');
    vi.mocked(recordClozePlayback).mockRejectedValueOnce(new Error('Connection lost'));
    await expect(view.result.current.flush()).rejects.toThrow('Connection lost');
    view.unmount();
    const utils = renderHook(() => useClozePlayback());
    await utils.result.current.flush();
    expect(vi.mocked(recordClozePlayback).mock.calls.map(([value]) => value)).toEqual([
      event,
      event,
    ]);
    expect(pendingClozePlaybacks('1')).toEqual([]);
  });

  it.each(['playback_outside_review', 'playback_expired'])(
    'continues the review after a terminal %s playback conflict',
    async (reason) => {
      const { result } = renderHook(() => useClozePlayback());
      act(() => result.current.enqueue('target', 'attempt', 'answer'));
      vi.mocked(recordClozePlayback).mockRejectedValueOnce(
        new JsonRequestError(reason, 409, { reason })
      );
      await result.current.flush();
      expect(pendingClozePlaybacks('1')).toEqual([]);
    }
  );

  it('drains playback added while a coalesced flush is awaiting its first response', async () => {
    let release: (() => void) | undefined;
    vi.mocked(recordClozePlayback).mockImplementationOnce(
      (event) =>
        new Promise((resolve) => {
          release = () => resolve(acknowledgement(event));
        })
    );
    const { result } = renderHook(() => useClozePlayback());
    act(() => result.current.enqueue('target', 'attempt', 'prompt'));
    const first = result.current.flush();
    act(() => result.current.enqueue('target', 'attempt', 'answer'));
    const second = result.current.flush();
    release?.();
    await Promise.all([first, second]);
    expect(recordClozePlayback).toHaveBeenCalledTimes(2);
    expect(pendingClozePlaybacks('1')).toEqual([]);
  });

  it('preserves the old account receipt when the account changes during upload', async () => {
    let release: (() => void) | undefined;
    vi.mocked(recordClozePlayback).mockImplementationOnce(
      (event) =>
        new Promise((resolve) => {
          release = () => resolve(acknowledgement(event));
        })
    );
    const { result, rerender } = renderHook(() => useClozePlayback());
    act(() => result.current.enqueue('target', 'attempt', 'answer'));
    const pending = result.current.flush();
    account.id = 2;
    rerender();
    release?.();
    await expect(pending).rejects.toThrow('account changed');
    expect(pendingClozePlaybacks('1')).toHaveLength(1);
    expect(pendingClozePlaybacks('2')).toEqual([]);
  });

  it('keeps damaged storage and rejects attempts to mutate queued playback', async () => {
    const { result } = renderHook(() => useClozePlayback());
    act(() => result.current.enqueue('target', 'attempt', 'answer'));
    const [event] = pendingClozePlaybacks('1');
    expect(() => enqueueClozePlayback('1', { ...event, targetId: 'other' })).toThrow('identity');
    localStorage.setItem('cloze-playback:1:damaged', '{');
    await expect(result.current.flush()).rejects.toThrow();
    expect(localStorage.getItem('cloze-playback:1:damaged')).toBe('{');
    expect(recordClozePlayback).not.toHaveBeenCalled();
  });
});
