import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { requestJson } from './apiClient';
import { beginClozeActivity } from './clozeActivityApi';

export default async function loadClozePolicyCards(
  targetId: string,
  ids: string[],
  previewId: string
) {
  const chunks: string[][] = [];
  for (let offset = 0; offset < ids.length; offset += 50)
    chunks.push(ids.slice(offset, offset + 50));
  const responses = await Promise.all(
    chunks.map((chunk) =>
      requestJson<{ cards: StudyCardSummary[] }>('/api/study/cards/batch', {
        method: 'POST',
        body: JSON.stringify({ ids: chunk }),
      })
    )
  );
  const cards = responses
    .flatMap((response) => response.cards)
    .map((card) => ({
      ...card,
      id: card.syncId ?? card.id,
    }));
  const returned = new Set(cards.map((card) => card.id));
  if (returned.size !== ids.length || ids.some((id) => !returned.has(id)))
    throw new Error('Some cards changed. Reload the learning settings before editing them.');
  // Fetching metadata is not exposure; acknowledge the deliberate preview before returning text to the UI.
  await beginClozeActivity(targetId, previewId, { kind: 'preview' });
  return cards;
}
