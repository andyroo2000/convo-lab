import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { listClozePilotTargets, type ClozePilotTarget } from './clozePilotApi';
import loadClozePolicyCards from './clozePolicyCards';

export interface ClozeSourceRetirement {
  source: StudyCardSummary;
  policyVersion: number;
}

function retirementTarget(targets: ClozePilotTarget[], id: string) {
  const target = targets.find((item) => item.id === id);
  if (!target) throw new Error('Reload the learning settings before retiring this source.');
  if (target.policy?.enabled === false)
    throw new Error('Enable rotating reviews before retiring the duplicate source.');
  return target;
}

function validateSource(source: StudyCardSummary, revision: number, targetId: string) {
  if (source.cardType !== 'cloze' || source.revision !== revision)
    throw new Error('Copy the current version of a duplicate cloze before retiring it.');
  if (source.clozeTargetId && source.clozeTargetId !== targetId)
    throw new Error('The source belongs to another word.');
}

export async function previewClozeSourceRetirement(
  targetId: string,
  sourceId: string,
  sourceRevision: number,
  previewId: string
): Promise<ClozeSourceRetirement> {
  const [{ targets }, cards] = await Promise.all([
    listClozePilotTargets(),
    loadClozePolicyCards(targetId, [sourceId], previewId),
  ]);
  const target = retirementTarget(targets, targetId);
  const source = cards[0];
  validateSource(source, sourceRevision, targetId);
  if (target.cards.some((card) => card.id === sourceId && card.kind === 'production'))
    throw new Error('The production anchor cannot retire itself.');
  const { policyVersion } = target;
  if (!Number.isInteger(policyVersion))
    throw new Error('Reload the learning settings before retiring this source.');
  return { source, policyVersion: policyVersion! };
}
