import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { requestJson } from './apiClient';
import type { ClozePolicy, ClozeCardRole } from './clozePolicyApi';

export type ClozePilotAction = 'reveal' | 'report' | 'bury' | 'again' | 'hard' | 'good' | 'easy';
export interface ClozePilotTarget {
  id: string;
  sense: string;
  timeZone: string;
  policy?: ClozePolicy;
  policyVersion?: number;
  cards: Array<{
    id: string;
    kind: 'production' | 'recognition';
    role?: ClozeCardRole | 'production';
    policyReason?: string | null;
    dueAt: string | null;
    availableAt: string | null;
  }>;
}
export interface ClozePilotAttempt {
  id: string;
  contextId: string | null;
  status: 'started' | 'revealed' | 'graded' | 'reported' | 'buried' | 'practice';
  primed?: boolean;
  practice?: boolean;
  initialLearning?: boolean;
  card: StudyCardSummary;
}
export interface ClozePilotResponse {
  target: ClozePilotTarget;
  attempt: ClozePilotAttempt | null;
}
const base = '/api/study/cloze-pilot';
export const listClozePilotTargets = () =>
  requestJson<{ targets: ClozePilotTarget[] }>(base, { cache: 'no-store' });
export type ClozeLessonScope = { pileId?: string; cohortId?: string };
export const beginClozePilot = (
  targetId: string,
  cardId?: string,
  lesson?: { scope?: ClozeLessonScope }
) =>
  requestJson<ClozePilotResponse>(`${base}/${encodeURIComponent(targetId)}/begin`, {
    method: 'POST',
    body: JSON.stringify({
      ...(cardId ? { cardId } : {}),
      ...(lesson ? { lesson: true, scope: lesson.scope ?? {} } : {}),
    }),
  });
export const actOnClozePilot = (targetId: string, attemptId: string, action: ClozePilotAction) =>
  requestJson<ClozePilotResponse>(
    `${base}/${encodeURIComponent(targetId)}/attempts/${encodeURIComponent(attemptId)}`,
    { method: 'POST', body: JSON.stringify({ action }) }
  );
