import { useId, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import useDeletionPreview from './useDeletionPreview';
import JournalAvatar from './JournalAvatar';
import { getTutorPreferences, tutorAvatar } from './journalTutor';
import useJournalModal from './useJournalModal';
import useJournalDraftClose from './useJournalDraftClose';
import type useJournalEditor from './useJournalEditor';
import './journalEntryDialogs.css';
import './journalDraftActions.css';

interface Props {
  ownerId: string;
  editor: ReturnType<typeof useJournalEditor>;
  onDismiss: () => void;
  onClose: () => void;
}

const DraftTutor = ({ ownerId }: { ownerId: string }) => {
  const preferences = useQuery({
    queryKey: ['journal-tutor', ownerId],
    queryFn: getTutorPreferences,
    staleTime: Infinity,
  });
  const data = preferences.data?.data;
  const tutor = data?.tutors.find((item) => item.id === data.selectedId) ?? data?.tutors[0];
  return <JournalAvatar src={tutor && tutorAvatar(tutor)} className="journal-draft-tutor" />;
};

function deletionScope(version: number) {
  return version > 0
    ? 'Delete this entry, replies and practice from all devices? You can’t undo this.'
    : 'Remove this draft from this device? You can’t undo this.';
}
function deleteLabel(preview: Props['editor']['draft']) {
  return preview ? 'Confirm deletion' : 'Delete draft';
}
function keepLabel(action: string | null) {
  return action === 'keep' ? 'Saving…' : 'Keep draft & close';
}
type CloseActionsProps = Pick<ReturnType<typeof useJournalDraftClose>, 'action' | 'finish'> & {
  preview: Props['editor']['draft'];
  setPreview: (draft: Props['editor']['draft']) => void;
  busy: boolean;
  check: ReturnType<typeof useDeletionPreview>;
  editor: Props['editor'];
};
function handleDeleteClick(
  detail: number,
  { preview, setPreview, editor, finish, check }: Omit<CloseActionsProps, 'busy' | 'action'>
) {
  if (detail > 1) return;
  if (!preview) setPreview(editor.draft);
  else
    finish('delete', preview, check.revision).then((ok) => {
      if (ok === false) setPreview(null);
    });
}
function useCancelFocus(preview: CloseActionsProps['preview'], busy: boolean) {
  return useCallback(
    (button: HTMLButtonElement | null) => {
      if (preview && !busy) button?.focus();
    },
    [preview, busy]
  );
}
function closeHeading(preview: CloseActionsProps['preview']) {
  return preview ? 'Delete this draft?' : 'Keep this draft?';
}
const CloseActions = ({
  preview,
  setPreview,
  busy,
  action,
  editor,
  finish,
  check,
}: CloseActionsProps) => {
  const cancelFocus = useCancelFocus(preview, busy);
  return (
    <div className="journal-draft-close-actions">
      <button
        type="button"
        className="journal-draft-button journal-draft-button--delete"
        disabled={busy || !check.ready}
        onClick={(event) =>
          handleDeleteClick(event.detail, { preview, setPreview, editor, finish, check })
        }
      >
        {action === 'delete' ? 'Deleting…' : deleteLabel(preview)}
      </button>
      <button
        type="button"
        className="journal-draft-button journal-draft-button--sage"
        ref={cancelFocus}
        disabled={busy}
        onClick={() => {
          if (preview) setPreview(null);
          else finish('keep').catch(() => undefined);
        }}
      >
        {preview ? 'Cancel' : keepLabel(action)}
      </button>
    </div>
  );
};

const JournalDraftCloseDialog = ({ ownerId, editor, onDismiss, onClose }: Props) => {
  const [preview, setPreview] = useState<typeof editor.draft>(null);
  const check = useDeletionPreview(preview?.id, preview?.expectedVersion);
  const dialog = useJournalModal();
  const labelId = useId();
  const descriptionId = useId();
  const { action, error, pending, finish } = useJournalDraftClose(ownerId, editor, onClose);
  const busy = Boolean(action);
  const message = error || editor.error;
  return createPortal(
    <dialog
      ref={dialog}
      className="journal-entry-dialog journal-draft-close"
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending.current) onDismiss();
      }}
    >
      <button
        type="button"
        className="journal-draft-dismiss"
        aria-label="Continue writing"
        disabled={busy}
        onClick={onDismiss}
      >
        <X size={18} aria-hidden="true" />
      </button>
      <div className="journal-draft-close-heading">
        <DraftTutor ownerId={ownerId} />
        <h2 id={labelId} className="journal-entry-dialog-heading">
          {closeHeading(preview)}
        </h2>
      </div>
      <p id={descriptionId} className="journal-draft-close-copy">
        {preview
          ? deletionScope(preview.expectedVersion)
          : 'Your writing is saved automatically. You can come back and finish it later.'}
      </p>
      {preview && <p className="journal-delete-body line-clamp-3">{preview.body}</p>}
      {message && (
        <p role="alert" className="journal-draft-close-error">
          {message}
        </p>
      )}
      <span role="status">{check.message}</span>
      <CloseActions
        check={check}
        preview={preview}
        setPreview={setPreview}
        busy={busy}
        action={action}
        editor={editor}
        finish={finish}
      />
    </dialog>,
    document.body
  );
};

export default JournalDraftCloseDialog;
