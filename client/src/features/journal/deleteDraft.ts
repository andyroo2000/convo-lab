import { JsonRequestError } from '../../lib/apiClient';
import { JournalDraftStore } from './journalDrafts';
import type { JournalDraft as Draft } from './types';
import { deleteJournalEntry } from './journalApi';
import { removeJournalDeviceData } from './journalDeviceCleanup';

function guardPreview(ownerId: string, draft: Draft, version: number) {
  const store = new JournalDraftStore(ownerId);
  const current = store.get(draft.id);
  const edited = current && current.editId !== draft.editId;
  if (version > draft.expectedVersion || edited)
    throw new Error('Writing changed. Reopen this draft before deleting it.');
  if (store.list().some((item) => item.rootEntryId === draft.id && item.body.length > 0))
    throw new Error('Copy or save your unsent reply before deleting.');
}
export default async function deleteDraft(
  ownerId: string,
  draft: Draft,
  version = 0,
  revision?: string
) {
  guardPreview(ownerId, draft, version);
  if (draft.expectedVersion > 0) {
    try {
      if (!revision) throw new Error('Check the conversation before deleting.');
      await deleteJournalEntry({ revision, id: draft.id, version: draft.expectedVersion });
    } catch (error) {
      // A retry may follow a successful server deletion but failed device cleanup.
      if (!(error instanceof JsonRequestError && error.status === 404)) throw error;
    }
  }
  guardPreview(ownerId, draft, version);
  removeJournalDeviceData(ownerId, draft.id);
}
