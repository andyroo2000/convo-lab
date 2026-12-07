import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ClozeContext } from '../../../lib/clozeContextApi';
import type { ClozeSourceRetirement } from '../../../lib/clozeSourceRetirement';
import { previewClozeSourceRetirement } from '../../../lib/clozeSourceRetirement';
import ClozeContextPublication from '../ClozeContextPublication';

vi.mock('../../../lib/clozeSourceRetirement', () => ({ previewClozeSourceRetirement: vi.fn() }));
const context = {
  id: 'context',
  targetId: 'target',
  editorVersion: 2,
  revision: 0,
  draft: { sentence: '雨です。', source_card_id: 'source', source_revision: 8 },
} as ClozeContext;
const plan = {
  source: { answer: { expression: '元の例文です。' } },
  policyVersion: 7,
} as ClozeSourceRetirement;
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(previewClozeSourceRetirement).mockResolvedValue(plan);
});

it('keeps ordinary publication independent and requires explicit confirmation for retirement', async () => {
  const publish = vi.fn().mockResolvedValue(true);
  render(<ClozeContextPublication context={context} busy={false} onPublish={publish} />);
  await userEvent.click(screen.getByRole('button', { name: 'Publish draft' }));
  expect(publish).toHaveBeenLastCalledWith({});
  await userEvent.click(screen.getByRole('button', { name: 'Review source retirement…' }));
  await screen.findByText('元の例文です。');
  const retire = screen.getByRole('button', { name: 'Publish and retire source' });
  expect(retire).toBeDisabled();
  expect(publish).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.click(retire);
  expect(publish).toHaveBeenLastCalledWith({
    retireSource: true,
    retireSameSenseConfirmed: true,
    expectedPolicyVersion: 7,
  });
});

it('hides source text after a failed preview and retains the preview identity for retry', async () => {
  vi.mocked(previewClozeSourceRetirement).mockRejectedValueOnce(new Error('Exposure unavailable'));
  render(<ClozeContextPublication context={context} busy={false} onPublish={vi.fn()} />);
  const preview = screen.getByRole('button', { name: 'Review source retirement…' });
  await userEvent.click(preview);
  await screen.findByRole('alert');
  expect(screen.queryByText('元の例文です。')).not.toBeInTheDocument();
  await userEvent.click(preview);
  await screen.findByText('元の例文です。');
  const { calls } = vi.mocked(previewClozeSourceRetirement).mock;
  expect(calls[0]).toEqual(calls[1]);
  await userEvent.click(preview);
  await waitFor(() => expect(previewClozeSourceRetirement).toHaveBeenCalledTimes(3));
  expect(calls[2][3]).not.toEqual(calls[1][3]);
});

it('clears an earlier approval and hides its plan when a fresh preview fails', async () => {
  render(<ClozeContextPublication context={context} busy={false} onPublish={vi.fn()} />);
  const preview = screen.getByRole('button', { name: 'Review source retirement…' });
  await userEvent.click(preview);
  await screen.findByText('元の例文です。');
  await userEvent.click(screen.getByRole('checkbox'));
  vi.mocked(previewClozeSourceRetirement).mockRejectedValueOnce(new Error('Source changed'));
  await userEvent.click(preview);
  await screen.findByRole('alert');
  expect(screen.queryByText('元の例文です。')).not.toBeInTheDocument();
  await userEvent.click(preview);
  await screen.findByText('元の例文です。');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
});
