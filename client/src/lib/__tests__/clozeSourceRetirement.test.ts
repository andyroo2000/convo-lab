import { beforeEach, expect, it, vi } from 'vitest';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { listClozePilotTargets } from '../clozePilotApi';
import loadClozePolicyCards from '../clozePolicyCards';
import { previewClozeSourceRetirement } from '../clozeSourceRetirement';

vi.mock('../clozePilotApi', () => ({ listClozePilotTargets: vi.fn() }));
vi.mock('../clozePolicyCards', () => ({ default: vi.fn() }));
const source = { id: 'source', revision: 8, cardType: 'cloze' } as StudyCardSummary;
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listClozePilotTargets).mockResolvedValue({
    targets: [
      {
        id: 'target',
        sense: 'word',
        timeZone: 'UTC',
        policyVersion: 7,
        cards: [{ id: 'anchor', kind: 'production', dueAt: null, availableAt: null }],
      },
    ],
  });
  vi.mocked(loadClozePolicyCards).mockResolvedValue([source]);
});
it('binds retirement to the verified source revision and target policy version', async () => {
  expect(await previewClozeSourceRetirement('target', 'source', 8, 'preview')).toEqual({
    source,
    policyVersion: 7,
  });
  expect(loadClozePolicyCards).toHaveBeenCalledWith('target', ['source'], 'preview');
});
it.each([
  { ...source, revision: 9 },
  { ...source, cardType: 'recognition' },
  { ...source, clozeTargetId: 'other' },
])('rejects stale or ineligible source %j', async (card) => {
  vi.mocked(loadClozePolicyCards).mockResolvedValue([card as StudyCardSummary]);
  await expect(previewClozeSourceRetirement('target', 'source', 8, 'preview')).rejects.toThrow();
});
it('does not retire the production anchor', async () => {
  await expect(previewClozeSourceRetirement('target', 'anchor', 8, 'preview')).rejects.toThrow(
    'anchor'
  );
});
it('does not offer retirement when the source preview cannot be recorded', async () => {
  vi.mocked(loadClozePolicyCards).mockRejectedValue(new Error('Exposure failed'));
  await expect(previewClozeSourceRetirement('target', 'source', 8, 'preview')).rejects.toThrow(
    'Exposure failed'
  );
});
