import { clozePlaybackSchema, type ClozePlayback } from './clozePlaybackApi';

const prefix = (ownerId: string) => `cloze-playback:${encodeURIComponent(ownerId)}:`;
const key = (ownerId: string, id: string) => `${prefix(ownerId)}${id}`;

export function enqueueClozePlayback(ownerId: string, event: ClozePlayback) {
  const storageKey = key(ownerId, event.id);
  const encoded = JSON.stringify(clozePlaybackSchema.parse(event));
  const previous = localStorage.getItem(storageKey);
  if (previous !== null && previous !== encoded)
    throw new Error('Queued audio cannot change identity.');
  // One key per immutable receipt avoids overwriting another tab's queued playback.
  localStorage.setItem(storageKey, encoded);
}

export function pendingClozePlaybacks(ownerId: string): ClozePlayback[] {
  const keys = Object.keys(localStorage).filter((candidate) =>
    candidate.startsWith(prefix(ownerId))
  );
  return keys
    .map((storageKey) => {
      const event = clozePlaybackSchema.parse(
        JSON.parse(localStorage.getItem(storageKey) ?? 'null')
      );
      if (storageKey !== key(ownerId, event.id))
        throw new Error('Stored audio identity is damaged.');
      return event;
    })
    .sort(
      (left, right) =>
        left.playedAt.localeCompare(right.playedAt) || left.id.localeCompare(right.id)
    );
}

export function acknowledgeClozePlayback(ownerId: string, event: ClozePlayback) {
  localStorage.removeItem(key(ownerId, event.id));
}
