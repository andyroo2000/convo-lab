import { requestJson } from './apiClient';
import type { ClozeContext } from './clozeContextApi';

export type ClozeGenerationKind = 'speech' | 'reading';
export interface ClozeGenerationRequest {
  id: string;
  expectedVersion: number;
  kind: ClozeGenerationKind;
}
export interface ClozeGeneration extends ClozeGenerationRequest {
  contextId: string;
  status: 'queued' | 'processing' | 'ready' | 'stale' | 'failed';
  error: string | null;
}

const path = (target: string, context: string) =>
  `/api/study/cloze-pilot/${encodeURIComponent(target)}/contexts/${encodeURIComponent(context)}/generations`;
export const startClozeGeneration = (
  target: string,
  context: string,
  request: ClozeGenerationRequest
) =>
  requestJson<{ generation: ClozeGeneration }>(path(target, context), {
    method: 'POST',
    body: JSON.stringify(request),
  });
export const getClozeGeneration = (target: string, context: string, id: string) =>
  requestJson<{ generation: ClozeGeneration; context: ClozeContext }>(
    `${path(target, context)}/${encodeURIComponent(id)}`,
    { cache: 'no-store' }
  );

export const generationPending = (generation: ClozeGeneration) =>
  ['queued', 'processing'].includes(generation.status);
