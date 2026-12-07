import { requestJson } from './apiClient';
import type { ClozePilotTarget } from './clozePilotApi';

export type ClozeCardRole =
  | 'audio'
  | 'meaning'
  | 'reading'
  | 'comprehension'
  | 'duplicate_production';
export interface ClozePolicy {
  path: 'production_first' | 'recognition_first' | 'keep_both';
  unlockAfter: 'successful_retrieval' | 'guru' | 'master';
  replaceMeaning: boolean;
  replaceAudio: boolean;
  keepListening: boolean;
  keepMeaning: boolean;
  separationHours: number;
  enabled: boolean;
  roles: Record<string, ClozeCardRole>;
  keepCardIds?: string[];
}
export const defaultClozePolicy: ClozePolicy = {
  path: 'production_first',
  unlockAfter: 'successful_retrieval',
  replaceMeaning: true,
  replaceAudio: false,
  keepListening: false,
  keepMeaning: false,
  separationHours: 24,
  enabled: true,
  roles: {},
  keepCardIds: [],
};
export const saveClozePolicy = (targetId: string, expectedVersion: number, settings: ClozePolicy) =>
  requestJson<{ target: ClozePilotTarget }>(
    `/api/study/cloze-pilot/${encodeURIComponent(targetId)}/policy`,
    {
      method: 'PUT',
      body: JSON.stringify({ expectedVersion, settings }),
    }
  );
