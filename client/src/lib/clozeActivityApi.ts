import { requestJson } from './apiClient';
import type { ClozePilotResponse } from './clozePilotApi';

export interface ClozeActivity {
  kind: 'preview' | 'audio' | 'practice';
  cardId?: string;
  contextId?: string;
}

export const beginClozeActivity = (targetId: string, activityId: string, activity: ClozeActivity) =>
  requestJson<ClozePilotResponse>(
    `/api/study/cloze-pilot/${encodeURIComponent(targetId)}/activities/${encodeURIComponent(activityId)}`,
    { method: 'POST', body: JSON.stringify(activity) }
  );
