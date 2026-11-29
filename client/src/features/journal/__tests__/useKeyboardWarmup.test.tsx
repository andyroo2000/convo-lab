import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import useKeyboardWarmup from '../useKeyboardWarmup';
import { saveKeyboardMode } from '../journalKeyboardPreference';
import { loadKeyboard } from '../journalKeyboardRuntime';

vi.mock('../journalKeyboardRuntime', () => ({ loadKeyboard: vi.fn() }));
const readiness = vi.fn(() => ({ state: 'loading' }));
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('crossOriginIsolated', true);
  vi.clearAllMocks();
  saveKeyboardMode('built-in');
  vi.mocked(loadKeyboard).mockResolvedValue({ readiness, retry: vi.fn(), attach: vi.fn() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('prepares the shared runtime before opening an editor and does not restart on rerenders', async () => {
  const { rerender } = renderHook(() => useKeyboardWarmup(true));
  expect(loadKeyboard).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(readiness).toHaveBeenCalledTimes(1);
  rerender();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(loadKeyboard).toHaveBeenCalledTimes(1);
});
it('does not download for the device keyboard preference', async () => {
  saveKeyboardMode('device');
  renderHook(() => useKeyboardWarmup(true));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(loadKeyboard).not.toHaveBeenCalled();
});
it('cancels scheduled preparation when signed out or switched to the device keyboard', async () => {
  const { rerender } = renderHook(({ enabled }) => useKeyboardWarmup(enabled), {
    initialProps: { enabled: false },
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(loadKeyboard).not.toHaveBeenCalled();
  rerender({ enabled: true });
  act(() => saveKeyboardMode('device'));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(loadKeyboard).not.toHaveBeenCalled();
});
it('does not start workers if background import finishes after unmount', async () => {
  let resolve!: (runtime: Awaited<ReturnType<typeof loadKeyboard>>) => void;
  vi.mocked(loadKeyboard).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  const { unmount } = renderHook(() => useKeyboardWarmup(true));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  unmount();
  await act(async () => {
    resolve({ readiness, retry: vi.fn(), attach: vi.fn() });
  });
  expect(readiness).not.toHaveBeenCalled();
});
it('leaves a failed background import for the editor retry flow', async () => {
  vi.mocked(loadKeyboard).mockRejectedValue(Error('offline'));
  renderHook(() => useKeyboardWarmup(true));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(readiness).not.toHaveBeenCalled();
});

it('downloads in other workspaces without starting workers that require isolation', async () => {
  vi.stubGlobal('crossOriginIsolated', false);
  const prepareAssets = vi.fn(async () => {});
  vi.mocked(loadKeyboard).mockResolvedValue({
    readiness,
    prepareAssets,
    retry: vi.fn(),
    attach: vi.fn(),
  });
  renderHook(() => useKeyboardWarmup(true));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(prepareAssets).toHaveBeenCalledTimes(1);
  expect(readiness).not.toHaveBeenCalled();
});
