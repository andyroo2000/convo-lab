import { clearPractice, deletedPrefix } from './practiceCleanup';
import { journalSyncPrefix } from './journalSyncStorage';
import { journalVersionPrefix } from './useJournalVersion';

const pendingPrefix = 'convolab:journal-account-deletion:';

function keys(storage: Storage): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => key !== null
  );
}

function isConversationDraft(storage: Storage, key: string, rootId: string) {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null')?.rootEntryId === rootId;
  } catch {
    return false;
  }
}

function removeSyncData(storage: Storage, ownerId: string, entryId?: string) {
  const syncPrefix = journalSyncPrefix(ownerId);
  keys(storage)
    .filter((key) => (entryId ? key === `${syncPrefix}${entryId}` : key.startsWith(syncPrefix)))
    .forEach((key) => storage.removeItem(key));
}

export function removeJournalDeviceData(ownerId: string, entryId?: string, storage = localStorage) {
  const versionPrefix = journalVersionPrefix(ownerId);
  keys(storage)
    .filter((key) =>
      entryId
        ? key === `${versionPrefix}${encodeURIComponent(entryId)}`
        : key.startsWith(versionPrefix)
    )
    .forEach((key) => storage.removeItem(key));
  removeSyncData(storage, ownerId, entryId);
  const draftPrefix = `convolab:journal:v1:${encodeURIComponent(ownerId)}:`;
  const answerPrefix = `convolab:journal-answer:${ownerId}:`;
  keys(storage).forEach((key) => {
    const isDraft =
      key.startsWith(draftPrefix) &&
      (!entryId ||
        key === `${draftPrefix}${entryId}` ||
        isConversationDraft(storage, key, entryId));
    const isAnswer = key.startsWith(entryId ? `${answerPrefix}${entryId}:` : answerPrefix);
    if (isDraft || isAnswer) storage.removeItem(key);
  });
}

export function removeDeletedAccountJournal(ownerId: string, storage = localStorage) {
  const marker = `${pendingPrefix}${ownerId}`;
  try {
    storage.setItem(marker, 'pending');
  } catch {
    // A full store may reject new keys while still allowing private data removal.
    console.warn('Could not persist the journal cleanup marker; attempting cleanup now.');
  }
  removeJournalDeviceData(ownerId, undefined, storage);
  clearPractice(ownerId);
  storage.setItem(`${deletedPrefix}${ownerId}`, '1');
  storage.removeItem(marker);
}

export function retryJournalDeviceCleanup(storage = localStorage) {
  keys(storage)
    .filter((key) => key.startsWith(pendingPrefix))
    .forEach((marker) => {
      removeDeletedAccountJournal(marker.slice(pendingPrefix.length), storage);
    });
}
