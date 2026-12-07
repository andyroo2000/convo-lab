import { z } from 'zod';
import { requestJson } from './apiClient';

export const clozePlaybackSchema = z.object({
  id: z.string().min(1),
  targetId: z.string().min(1),
  attemptId: z.string().min(1),
  surface: z.enum(['prompt', 'answer']),
  playedAt: z.iso.datetime(),
});
export type ClozePlayback = z.infer<typeof clozePlaybackSchema>;
const outcomeSchema = z.object({
  outcome: z.object({
    activityId: z.string(),
    attemptId: z.string(),
    status: z.literal('recorded'),
    invalidatedReviewIds: z.array(z.string()),
  }),
});

export async function recordClozePlayback(event: ClozePlayback) {
  const result = outcomeSchema.parse(
    await requestJson<unknown>(
      `/api/study/cloze-pilot/${encodeURIComponent(event.targetId)}/attempts/${encodeURIComponent(event.attemptId)}/audio/${encodeURIComponent(event.id)}`,
      { method: 'POST', body: JSON.stringify({ surface: event.surface, playedAt: event.playedAt }) }
    )
  );
  if (result.outcome.activityId !== event.id || result.outcome.attemptId !== event.attemptId) {
    throw new Error('The audio acknowledgement did not match this playback.');
  }
  return result.outcome;
}
