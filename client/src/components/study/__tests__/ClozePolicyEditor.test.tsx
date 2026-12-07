import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClozePolicyEditor from '../ClozePolicyEditor';
import { listClozePilotTargets, type ClozePilotTarget } from '../../../lib/clozePilotApi';
import { defaultClozePolicy, saveClozePolicy } from '../../../lib/clozePolicyApi';

vi.mock('../../../lib/clozePilotApi', () => ({ listClozePilotTargets: vi.fn() }));
vi.mock('../../../lib/clozePolicyApi', async (original) => ({
  ...(await original<typeof import('../../../lib/clozePolicyApi')>()),
  saveClozePolicy: vi.fn(),
}));
const target: ClozePilotTarget = {
  id: 'word',
  sense: 'postpone',
  timeZone: 'America/New_York',
  cards: [],
  policyVersion: 4,
  policy: { ...defaultClozePolicy, roles: { listening: 'audio' } },
};
const renderEditor = () =>
  render(
    <MemoryRouter>
      <ClozePolicyEditor targetId="word" />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listClozePilotTargets).mockResolvedValue({ targets: [target] });
  vi.mocked(saveClozePolicy).mockResolvedValue({ target: { ...target, policyVersion: 5 } });
});

describe('Cloze learning settings', () => {
  it('saves the explicit path, threshold, spacing and overrides without dropping card roles', async () => {
    renderEditor();
    await userEvent.selectOptions(
      await screen.findByLabelText('Learning path'),
      'recognition_first'
    );
    await userEvent.selectOptions(screen.getByLabelText('Start production after'), 'guru');
    const spacing = screen.getByLabelText('Minimum spacing between siblings (hours)');
    await userEvent.clear(spacing);
    await userEvent.type(spacing, '48');
    await userEvent.click(screen.getByLabelText('Keep listening reviews'));
    await userEvent.click(screen.getByRole('button', { name: 'Save learning settings' }));
    await screen.findByText('Learning settings saved.');
    expect(saveClozePolicy).toHaveBeenCalledWith('word', 4, {
      ...target.policy,
      path: 'recognition_first',
      unlockAfter: 'guru',
      separationHours: 48,
      keepListening: true,
    });
  });

  it('keeps edits after a conflict and reloads the current version only on request', async () => {
    vi.mocked(saveClozePolicy).mockRejectedValueOnce(
      new Error('The learning settings changed. Reload before saving.')
    );
    renderEditor();
    await userEvent.selectOptions(await screen.findByLabelText('Learning path'), 'keep_both');
    await userEvent.click(screen.getByRole('button', { name: 'Save learning settings' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Learning path')).toHaveValue('keep_both');
    expect(listClozePilotTargets).toHaveBeenCalledOnce();
    vi.mocked(listClozePilotTargets).mockResolvedValue({
      targets: [{ ...target, policyVersion: 9 }],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Reload saved settings' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Learning path')).toHaveValue('production_first')
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save learning settings' }));
    await waitFor(() => expect(saveClozePolicy).toHaveBeenLastCalledWith('word', 9, target.policy));
  });
});
