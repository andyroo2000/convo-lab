import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { requestJson } from './apiClient';

export type ClozePilotAction = 'reveal' | 'report' | 'bury' | 'again' | 'hard' | 'good' | 'easy';
export interface ClozePilotTarget {
  id: string;
  sense: string;
  timeZone: string;
  cards: Array<{
    id: string;
    kind: 'production' | 'recognition';
    dueAt: string | null;
    availableAt: string | null;
  }>;
}
export interface ClozePilotAttempt {
  id: string;
  contextId: string | null;
  status: 'started' | 'revealed' | 'graded' | 'reported' | 'buried';
  card: StudyCardSummary;
}
export interface ClozePilotResponse {
  target: ClozePilotTarget;
  attempt: ClozePilotAttempt | null;
}
const base = '/api/study/cloze-pilot';
export const listClozePilotTargets = () =>
  requestJson<{ targets: ClozePilotTarget[] }>(base, { cache: 'no-store' });
export const beginClozePilot = (targetId: string) =>
  requestJson<ClozePilotResponse>(`${base}/${encodeURIComponent(targetId)}/begin`, {
    method: 'POST',
  });
export const actOnClozePilot = (targetId: string, attemptId: string, action: ClozePilotAction) =>
  requestJson<ClozePilotResponse>(
    `${base}/${encodeURIComponent(targetId)}/attempts/${encodeURIComponent(attemptId)}`,
    { method: 'POST', body: JSON.stringify({ action }) }
  );
