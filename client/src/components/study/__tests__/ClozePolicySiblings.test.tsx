import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClozePolicyForm from '../ClozePolicyForm';
import { defaultClozePolicy } from '../../../lib/clozePolicyApi';
import type { ClozePilotTarget } from '../../../lib/clozePilotApi';
import loadClozePolicyCards from '../../../lib/clozePolicyCards';
import { baseCard } from './studyCardPreviewFixtures';

vi.mock('../../../lib/clozePolicyCards', () => ({ default: vi.fn() }));
const policy = {
  ...defaultClozePolicy,
  roles: { listening: 'audio' as const, duplicate: 'duplicate_production' as const },
};
const target: ClozePilotTarget = {
  id: 'word',
  sense: 'postpone',
  timeZone: 'UTC',
  policy,
  policyVersion: 2,
  cards: [
    { id: 'anchor', kind: 'production', dueAt: null, availableAt: null },
    { id: 'listening', kind: 'recognition', role: 'audio', dueAt: null, availableAt: null },
    {
      id: 'duplicate',
      kind: 'recognition',
      role: 'duplicate_production',
      dueAt: null,
      availableAt: null,
      policyReason: 'duplicate_production_retired',
    },
  ],
};
const details = ['listening', 'duplicate'].map((id) => ({
  ...baseCard,
  id,
  answer: { ...baseCard.answer, expression: id },
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(loadClozePolicyCards).mockResolvedValue(details);
});

describe('Cloze sibling controls', () => {
  it('loads only on deliberate preview and saves targeted reading and a reversible duplicate override', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(<ClozePolicyForm policy={policy} target={target} busy={false} onSave={save} />);
    expect(loadClozePolicyCards).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Show sibling cards' }));
    const listening = await screen.findByRole('group', { name: 'listening' });
    const duplicate = screen.getByRole('group', { name: 'duplicate' });
    expect(within(duplicate).queryByRole('combobox')).not.toBeInTheDocument();
    await userEvent.selectOptions(within(listening).getByLabelText('Review objective'), 'reading');
    await userEvent.click(within(duplicate).getByLabelText('Keep practising this card'));
    await userEvent.click(screen.getByRole('button', { name: 'Save learning settings' }));
    expect(save).toHaveBeenCalledWith({
      ...policy,
      roles: { listening: 'reading', duplicate: 'duplicate_production' },
      keepCardIds: ['duplicate'],
    });
    expect(loadClozePolicyCards).toHaveBeenCalledWith(
      'word',
      ['listening', 'duplicate'],
      expect.any(String)
    );
  });

  it('keeps details hidden after a failed preview and reuses the receipt identity on retry', async () => {
    vi.mocked(loadClozePolicyCards).mockRejectedValueOnce(new Error('Preview not acknowledged'));
    render(<ClozePolicyForm policy={policy} target={target} busy={false} onSave={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show sibling cards' }));
    await screen.findByText('Preview not acknowledged');
    expect(screen.queryByRole('group', { name: 'listening' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show sibling cards' }));
    await screen.findByRole('group', { name: 'listening' });
    expect(vi.mocked(loadClozePolicyCards).mock.calls[1]).toEqual(
      vi.mocked(loadClozePolicyCards).mock.calls[0]
    );
  });
});
