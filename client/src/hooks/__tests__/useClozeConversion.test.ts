import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  applyClozeConversion,
  previewClozeConversion,
  type ClozeConversionPlan,
} from '../../lib/clozeConversionApi';
import ClozeConversionStorage from '../../lib/clozeConversionStorage';
import conversionFixture from '../../lib/__tests__/clozeConversionFixture';
import { JsonRequestError } from '../../lib/apiClient';
import useClozeConversion from '../useClozeConversion';

vi.mock('../../lib/clozeConversionApi', () => ({
  previewClozeConversion: vi.fn(),
  applyClozeConversion: vi.fn(),
}));
beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  vi.mocked(previewClozeConversion).mockImplementation(async (id, definition) => ({
    plan: { id, definition, appliedAt: null, targetId: null, cards: [] },
  }));
});
it('persists before submitting and retries the identical receipt after remount', async () => {
  const { definition } = conversionFixture();
  const converted = vi.fn();
  const view = renderHook(() => useClozeConversion('owner', converted));
  await act(() => view.result.current.start(definition));
  vi.mocked(applyClozeConversion).mockImplementationOnce(async (id, receipt) => {
    expect(new ClozeConversionStorage('owner').pending()[0]).toMatchObject({ id, receipt });
    throw new Error('Network lost');
  });
  await act(() => view.result.current.apply());
  const saved = new ClozeConversionStorage('owner').pending()[0];
  view.unmount();
  const utils = renderHook(() => useClozeConversion('owner', converted));
  vi.mocked(applyClozeConversion).mockResolvedValue({
    plan: { id: saved.id, appliedAt: '2026-12-07T12:00:00Z' } as ClozeConversionPlan,
    target: { id: definition.targetId } as never,
  });
  await act(() => utils.result.current.retry());
  expect(applyClozeConversion).toHaveBeenLastCalledWith(saved.id, saved.receipt);
  expect(new ClozeConversionStorage('owner').pending()).toEqual([]);
  expect(converted).toHaveBeenCalledWith(definition.targetId);
});
it('retains uncertain failures but allows new choices after a definite stale-card conflict', async () => {
  const { definition } = conversionFixture();
  const view = renderHook(() => useClozeConversion('owner', vi.fn()));
  await act(() => view.result.current.start(definition));
  vi.mocked(applyClozeConversion).mockRejectedValue(
    new JsonRequestError('Card changed', 409, { reason: 'conversion_stale' })
  );
  await act(() => view.result.current.apply());
  expect(view.result.current.pending?.rejected).toBe(true);
  await act(() => view.result.current.reset());
  expect(new ClozeConversionStorage('owner').pending()).toEqual([]);
});
it('ignores a completed request after the account changes', async () => {
  const { definition } = conversionFixture();
  let resolve!: (value: { plan: ClozeConversionPlan }) => void;
  vi.mocked(previewClozeConversion).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  const view = renderHook(({ owner }) => useClozeConversion(owner, vi.fn()), {
    initialProps: { owner: 'view' },
  });
  let task!: Promise<void>;
  act(() => {
    task = view.result.current.start(definition);
  });
  const saved = new ClozeConversionStorage('view').pending()[0];
  view.rerender({ owner: 'utils' });
  await act(async () => {
    resolve({ plan: { id: saved.id, definition, appliedAt: null, targetId: null, cards: [] } });
    await task;
  });
  expect(view.result.current.plan).toBeNull();
  expect(new ClozeConversionStorage('view').pending()).toHaveLength(1);
  expect(new ClozeConversionStorage('utils').pending()).toEqual([]);
});
it('sends no request if durable storage fails', async () => {
  const { definition } = conversionFixture();
  const view = renderHook(() => useClozeConversion('owner', vi.fn()));
  const storage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage full');
  });
  await act(() => view.result.current.start(definition));
  await waitFor(() => expect(view.result.current.error).toContain('Storage full'));
  expect(previewClozeConversion).not.toHaveBeenCalled();
  storage.mockRestore();
});
