import resolveJournalConflict from './resolveJournalConflict';
import type { useJournalSync } from './JournalSyncContext';
import { type JournalDraftStore, newJournalDraft } from './journalDrafts';
import type { JournalDraft, JournalEntry } from './types';

export function switchVersion({
  entry,
  copy,
  draft,
  conflict,
  busy,
  store,
  outbox,
  acceptSave,
  setError,
}: {
  entry: JournalEntry;
  copy: JournalDraft | null;
  draft: JournalDraft | null;
  conflict: boolean;
  busy: boolean;
  store: JournalDraftStore;
  outbox: ReturnType<typeof useJournalSync>['outbox'];
  acceptSave: (entry: JournalEntry) => void;
  setError: (error: string) => void;
}) {
  if (!conflict || busy) return;
  if (!draft || entry.id !== draft.id) return;
  try {
    resolveJournalConflict(draft, copy, store, outbox);
    acceptSave(entry);
  } catch {
    setError('Could not safely switch versions. Check your saved copy in Contents.');
  }
}

export function copyWriting(
  draft: JournalDraft | null,
  store: JournalDraftStore,
  setError: (message: string) => void
): JournalDraft | null {
  if (!draft) return null;
  const copy = {
    ...newJournalDraft(),
    title: draft.title,
    body: draft.body,
    entryDate: draft.entryDate,
  };
  try {
    store.put(copy);
    return copy;
  } catch {
    setError('Could not save a new draft on this device.');
    return null;
  }
}
