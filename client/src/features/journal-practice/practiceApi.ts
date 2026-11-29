import { requestJson } from '../../lib/apiClient';
import type { PracticeRequest, PracticeSession } from './types';

async function sessionRequest(path: string, options?: RequestInit) {
  return (await requestJson<{ data: PracticeSession }>(path, options)).data;
}
export const preparePractice = (entryId: string, analysisId: string) =>
  sessionRequest(`/api/journal/entries/${encodeURIComponent(entryId)}/practice`, {
    method: 'POST',
    body: JSON.stringify({ analysisId }),
  });
export const getPractice = (id: string, signal?: AbortSignal) =>
  sessionRequest(`/api/journal/practice/${encodeURIComponent(id)}`, { signal });
export const sendPractice = (id: string, input: PracticeRequest) =>
  sessionRequest(`/api/journal/practice/${encodeURIComponent(id)}/turn`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
export const retryPractice = (id: string) =>
  sessionRequest(`/api/journal/practice/${encodeURIComponent(id)}/retry`, { method: 'POST' });
