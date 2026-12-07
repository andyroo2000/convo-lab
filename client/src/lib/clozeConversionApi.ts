import { requestJson } from './apiClient';
import type { ClozeContextContent } from './clozeContextApi';
import type { ClozePilotTarget } from './clozePilotApi';

export type ConversionRole = 'audio' | 'meaning' | 'reading' | 'comprehension';
export interface ClozeConversionDefinition {
  targetId: string;
  productionCardId: string;
  recognitionCardIds: string[];
  retireProductionCardIds: string[];
  label: string;
  reading: string;
  sense: string;
  timeZone: string;
  roles: Record<string, ConversionRole>;
  contexts: Array<{
    id: string;
    content: ClozeContextContent;
    sourceCardId: string;
    sourceRevision: number;
  }>;
}
export interface ClozeConversionPlan {
  id: string;
  appliedAt: string | null;
  targetId: string | null;
  definition: ClozeConversionDefinition;
  cards: Array<{
    id: string;
    cardType: string;
    studyStatus: string;
    dueAt: string | null;
    lastReviewedAt: string | null;
  }>;
}
export interface ConversionPreviewReceipt {
  previewId: string;
  previewedAt: string;
}
const base = (id: string) => `/api/study/cloze-conversions/${encodeURIComponent(id)}`;
export const previewClozeConversion = (id: string, definition: ClozeConversionDefinition) =>
  requestJson<{ plan: ClozeConversionPlan }>(base(id), {
    method: 'PUT',
    body: JSON.stringify({ definition, sameSenseConfirmed: true }),
  });
export const applyClozeConversion = (id: string, receipt: ConversionPreviewReceipt) =>
  requestJson<{ plan: ClozeConversionPlan; target: ClozePilotTarget }>(`${base(id)}/apply`, {
    method: 'POST',
    body: JSON.stringify(receipt),
  });
