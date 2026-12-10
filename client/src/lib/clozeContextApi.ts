import type { StudyMediaRef } from '@languageflow/shared/src/types';
import { requestJson } from './apiClient';

export interface ClozeContextContent {
  sentence: string;
  blank_start?: number | null;
  blank_length?: number | null;
  reading?: string | null;
  translation?: string | null;
  cue?: string | null;
  accepted_answers?: string[];
  audio_asset_id?: string | null;
  audio_text?: string | null;
  audio_source?: 'imported' | 'generated' | 'recorded' | null;
  pronunciation?: string | null;
  voice_id?: string | null;
  source_reference?: string | null;
  source_card_id?: string;
  source_revision?: number;
}

export interface ClozeContext {
  id: string;
  targetId: string;
  revision: number;
  editorVersion: number;
  bundle?: { answer?: { answerAudio?: StudyMediaRef } };
  draft: ClozeContextContent | null;
  published: ClozeContextContent | null;
  disabledAt: string | null;
  removedAt: string | null;
}

export interface ClozeContextWorkspace {
  target: { id: string; label: string; sense: string };
  contexts: ClozeContext[];
}

export type ClozeContextAction =
  | 'save'
  | 'publish'
  | 'disable'
  | 'remove'
  | 'enable'
  | 'preview'
  | 'copy';

export interface ClozeContextChange {
  action: ClozeContextAction;
  expectedVersion: number;
  content?: ClozeContextContent;
  sourceCardId?: string;
  sourceRevision?: number;
  sameSenseConfirmed?: boolean;
  audioMatchesConfirmed?: boolean;
  previewId?: string;
  retireSource?: boolean;
  retireSameSenseConfirmed?: boolean;
  expectedPolicyVersion?: number;
}

const base = (targetId: string) =>
  `/api/study/cloze-pilot/${encodeURIComponent(targetId)}/contexts`;
export const getClozeContexts = (targetId: string) =>
  requestJson<ClozeContextWorkspace>(base(targetId), { cache: 'no-store' });

export const changeClozeContext = (
  targetId: string,
  contextId: string,
  payload: ClozeContextChange
) =>
  requestJson<{ context: ClozeContext }>(`${base(targetId)}/${encodeURIComponent(contextId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
