import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import useFinalDraft from '../useFinalDraft';

const key = 'convolab:journal-answer:owner:root:reply:final';
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.removeItem(key);
});

it('keeps the revision at editor open even without a recovered edit', () => {
  const { result, rerender } = renderHook((base: string) => useFinalDraft(key, base, 'old'), {
    initialProps: '1',
  });
  act(() => result.current.edit('my edit'));
  rerender('2');
  expect(result.current.stale).toBe(true);
  act(() => result.current.edit('overwrite'));
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ base: '1', value: 'my edit' });
});

it('does not block on an already applied edit if cleanup failed', () => {
  localStorage.setItem(key, JSON.stringify({ base: '1', value: 'saved' }));
  const { result } = renderHook(() => useFinalDraft(key, '2', 'saved'));
  expect(result.current).toMatchObject({ stale: false, recovered: false, value: 'saved' });
});

it('preserves text in memory and warns on storage failure', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  const { result } = renderHook(() => useFinalDraft(key, '1', 'saved'));
  act(() => result.current.edit('keep me'));
  expect(result.current).toMatchObject({ failed: true, value: 'keep me' });
});
