import type { JournalDraftStore } from './journalDrafts';
import type JournalDraftOutbox from './journalDraftOutbox';
import type { JournalDraft } from './types';

function verifyCopy(
  copy: JournalDraft,
  store: JournalDraftStore,
  outbox: JournalDraftOutbox | null
) {
  if (store.get(copy.id)?.editId === copy.editId) return;
  if (outbox?.receipts.get(copy.id)?.sent.editId !== copy.editId) throw new Error();
}
export default function resolveJournalConflict(
  draft: JournalDraft,
  copy: JournalDraft | null,
  store: JournalDraftStore,
  outbox: JournalDraftOutbox | null
) {
  if (copy) verifyCopy(copy, store, outbox);
  if (outbox) {
    outbox.discardConflict(draft);
    return;
  }
  if (store.get(draft.id)?.editId !== draft.editId) throw new Error();
  store.discard(draft);
}
