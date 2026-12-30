import { useEffect, useRef, type ReactNode } from 'react';
import useFinalDraft from './useFinalDraft';
import JournalPaper from './JournalPaper';
import JournalWritingField from './JournalWritingField';
import type { JournalDocumentControls } from './useJournalDocument';
import './journalDraftActions.css';

interface Props {
  text: string;
  draftKey: string;
  analysisId: string;
  revision: number;
  controls: JournalDocumentControls;
  onClose: () => void;
  heading?: ReactNode;
}

function canSave(text: string, busy: boolean) {
  return !busy && text.trim().length > 0;
}

const FinalNotice = ({ draft }: { draft: ReturnType<typeof useFinalDraft> }) => {
  if (draft.failed)
    return <p role="alert">Device storage is unavailable. Copy your writing before leaving.</p>;
  if (draft.stale)
    return (
      <p role="alert">
        Final changed online. Copy the recovered edit before choosing Cancel to discard it.
      </p>
    );
  if (draft.recovered)
    return <p role="status">Recovered an unfinished edit. Cancel discards it.</p>;
  return <p className="text-xs">Unfinished edits stay on this device. Cancel discards them.</p>;
};
function useSaveFinal(
  draft: ReturnType<typeof useFinalDraft>,
  { controls, text, revision }: Pick<Props, 'controls' | 'text' | 'revision'>,
  close: () => void
) {
  const { value, stale } = draft;
  const pending = useRef(false);
  return async function save() {
    if (stale) return;
    if (pending.current || controls.busy) return;
    if (value === text) {
      close();
      return;
    }
    pending.current = true;
    try {
      if (await controls.change({ text: value }, revision)) close();
    } finally {
      pending.current = false;
    }
  };
}
const JournalFinalEditor = ({
  draftKey,
  analysisId,
  text,
  revision,
  controls,
  onClose,
  heading,
}: Props) => {
  const draft = useFinalDraft(draftKey, JSON.stringify([analysisId, revision]), text);
  const { value } = draft;
  const close = () => {
    draft.discard();
    onClose();
  };
  const field = useRef<HTMLTextAreaElement>(null);
  const save = useSaveFinal(draft, { controls, text, revision }, close);
  useEffect(() => {
    field.current?.focus();
  }, []);
  return (
    <form
      className="space-y-4"
      aria-label="Edit final version"
      onSubmit={(event) => {
        event.preventDefault();
        save().catch(() => undefined);
      }}
    >
      <FinalNotice draft={draft} />
      <JournalPaper heading={heading}>
        <JournalWritingField
          className="journal-writing-field--paper"
          fieldRef={field}
          aria-label="Final text"
          value={value}
          readOnly={draft.stale}
          maxLength={30000}
          disabled={controls.busy}
          onChange={(event) => draft.edit(event.target.value)}
        />
      </JournalPaper>
      {controls.error && (
        <p role="alert" className="text-sm text-rose-700">
          {controls.error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          className="journal-draft-button"
          disabled={controls.busy}
          onClick={close}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="journal-draft-button journal-draft-button--sage"
          disabled={!canSave(value, controls.busy || draft.stale)}
        >
          {controls.busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
};
export default JournalFinalEditor;
