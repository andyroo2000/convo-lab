import { useEffect, useRef, useState } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { JsonRequestError } from '../../lib/apiClient';
import { useJournalSync } from './JournalSyncContext';
import type JournalDraftOutbox from './journalDraftOutbox';
import { JournalDraftStore } from './journalDrafts';
import { deleteJournalEntry } from './journalApi';
import { removeJournalDeviceData } from './journalDeviceCleanup';
import type useJournalEditor from './useJournalEditor';

type Editor = ReturnType<typeof useJournalEditor>;

type Draft = NonNullable<Editor['draft']>;
function guardPreview(ownerId: string, draft: Draft, version: number) {
  const store = new JournalDraftStore(ownerId);
  const current = store.get(draft.id);
  const edited = current && current.editId !== draft.editId;
  if (version > draft.expectedVersion || edited)
    throw new Error('Writing changed. Reopen this draft before deleting it.');
  if (store.list().some((item) => item.rootEntryId === draft.id && item.body.length > 0))
    throw new Error('Copy or save your unsent reply before deleting.');
}
async function deleteDraft(ownerId: string, draft: Draft, version = 0) {
  guardPreview(ownerId, draft, version);
  if (draft.expectedVersion > 0) {
    try {
      await deleteJournalEntry({ id: draft.id, version: draft.expectedVersion });
    } catch (error) {
      // A retry may follow a successful server deletion but failed device cleanup.
      if (!(error instanceof JsonRequestError && error.status === 404)) throw error;
    }
  }
  guardPreview(ownerId, draft, version);
  removeJournalDeviceData(ownerId, draft.id);
}

async function keepDraft(editor: Editor, outbox: JournalDraftOutbox | null) {
  if (await editor.save()) return true;
  if (outbox?.blocked.has(editor.draft?.id ?? '')) return false;
  return editor.locallySaved;
}

async function closeDraft(
  ownerId: string,
  editor: Editor,
  kind: 'keep' | 'delete',
  client: QueryClient,
  outbox: JournalDraftOutbox | null
) {
  if (kind === 'keep') return keepDraft(editor, outbox);
  if (!editor.draft) return false;
  const { draft } = editor;
  if (outbox) await outbox.mutate(draft.id, (version) => deleteDraft(ownerId, draft, version));
  else await deleteDraft(ownerId, draft);
  client.invalidateQueries({ queryKey: ['journal-archive', ownerId] }).catch(() => undefined);
  client.invalidateQueries({ queryKey: ['journal-conversation', ownerId] }).catch(() => undefined);
  return true;
}

function closeError(reason: unknown) {
  return reason instanceof Error ? reason.message : 'Could not close this draft. Please try again.';
}

function verifyDraft(editor: Editor, preview?: Draft) {
  if (!preview) return;
  if (
    preview.editId !== editor.draft?.editId ||
    preview.expectedVersion !== editor.draft.expectedVersion
  )
    throw new Error('Writing changed. Review your draft again before deleting.');
}

export default function useJournalDraftClose(ownerId: string, editor: Editor, onClose: () => void) {
  const client = useQueryClient();
  const { outbox } = useJournalSync();
  const active = useRef(true);
  const pending = useRef(false);
  const [action, setAction] = useState<'keep' | 'delete' | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function finish(kind: 'keep' | 'delete', preview?: Draft) {
    if (pending.current) return;
    pending.current = true;
    setAction(kind);
    setError('');
    try {
      verifyDraft(editor, preview);
      const success = await closeDraft(ownerId, editor, kind, client, outbox);
      if (!success)
        throw new Error('Could not save online. Your draft is still open. Please try again.');
      if (active.current) onClose();
    } catch (reason) {
      if (active.current) setError(closeError(reason));
    } finally {
      pending.current = false;
      if (active.current) setAction(null);
    }
  }

  return { action, error, pending, finish };
}
