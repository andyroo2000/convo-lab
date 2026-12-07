import type { StudyCardSummary } from '@languageflow/shared/src/types';

export const rotatingReviewHeaders = {
  'X-ConvoLab-Review-Capabilities': 'rotating_cloze_online_v1',
};

// A malformed rotating card must never fall back to ordinary grading or anchor audio.
export const needsFrozenStudyAttempt = (card?: StudyCardSummary | null) =>
  Boolean(card?.clozeTargetId || card?.requiredReviewCapability);
