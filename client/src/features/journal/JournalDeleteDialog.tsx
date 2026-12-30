import { useId, useRef, useState } from 'react';
import useDeletionPreview from './useDeletionPreview';
import useJournalModal from './useJournalModal';
import './journalEntryDialogs.css';
import type useJournalArchive from './useJournalArchive';

type Archive = ReturnType<typeof useJournalArchive>;
interface Props {
  entry: Archive['entries'][number];
  remove: Archive['remove'];
  onCancel: () => void;
  onDeleted: (id: string) => void;
}

function useDeletion({ entry, remove, onCancel, onDeleted }: Props) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function confirm(revision?: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (await remove({ ...entry, revision })) {
        onDeleted(entry.id);
        onCancel();
      } else {
        setError(
          'Could not finish deleting this entry. Cancel and review the latest conversation.'
        );
      }
    } catch {
      setError('Could not delete this entry. Cancel and open Delete again to retry.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { pending, busy, error, confirm };
}

function canConfirm(busy: boolean, ready: boolean, error: string) {
  return !busy && ready && !error;
}
const JournalDeleteDialog = ({ entry, remove, onCancel, onDeleted }: Props) => {
  const { pending, busy, error, confirm } = useDeletion({ entry, remove, onCancel, onDeleted });
  const check = useDeletionPreview(entry.id, entry.version);
  const dialog = useJournalModal();
  const labelId = useId();
  const descriptionId = useId();
  const kind = entry.version === 0 ? 'draft' : 'entry';

  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending.current) onCancel();
      }}
      className="journal-entry-dialog"
    >
      <h2 id={labelId} className="journal-entry-dialog-heading">
        Delete this {kind}?
      </h2>
      <p id={descriptionId} className="journal-delete-description">
        {entry.version
          ? 'Delete this entry, replies and practice from all devices?'
          : 'Remove this draft from this device?'}{' '}
        You can’t undo this action. <span role="status">{check.message}</span>
      </p>
      <div className="journal-delete-preview">
        <p className="journal-delete-title">{entry.title || 'Untitled entry'}</p>
        <p className="journal-delete-date">{entry.entryDate}</p>
        <p className="journal-delete-body line-clamp-3">{entry.body || 'Empty draft'}</p>
      </div>
      {error && (
        <p role="alert" className="journal-entry-dialog-error">
          {error}
        </p>
      )}
      <div className="journal-entry-dialog-actions">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="journal-entry-dialog-cancel"
        >
          Keep {kind}
        </button>
        <button
          type="button"
          disabled={!canConfirm(busy, check.ready, error)}
          onClick={() => confirm(check.revision)}
          className="journal-delete-confirm"
        >
          {busy ? 'Deleting…' : `Delete ${kind}`}
        </button>
      </div>
    </dialog>
  );
};

export default JournalDeleteDialog;
