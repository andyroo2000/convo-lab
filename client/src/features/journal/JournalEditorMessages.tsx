import { useContext } from 'react';
import JournalDeskContext from './JournalDeskContext';
import JournalConflictActions from './JournalConflictActions';
import type useJournalEditor from './useJournalEditor';
import type useJournalAnalysis from './useJournalAnalysis';
import type { JournalAnalysis } from './types';

type Editor = ReturnType<typeof useJournalEditor>;

const ReturnToContents = ({ onClose }: { onClose: () => void }) => {
  const { contentsButton, contentsDisabled } = useContext(JournalDeskContext);
  if (!contentsButton)
    return (
      <button type="button" className="btn-secondary" onClick={onClose}>
        Open blank page
      </button>
    );
  return (
    <button
      type="button"
      className="btn-secondary"
      disabled={contentsDisabled}
      onClick={() => contentsButton.current?.click()}
    >
      Back to Contents
    </button>
  );
};

const LoadActions = ({ editor, onClose }: { editor: Editor; onClose?: () => void }) =>
  !editor.draft && editor.loadFailed ? (
    <div className="flex flex-wrap gap-3">
      <button type="button" className="btn-secondary" onClick={editor.retryLoad}>
        Retry
      </button>
      {onClose && <ReturnToContents onClose={onClose} />}
    </div>
  ) : null;
export const EditorMessages = ({
  editor,
  onOpen,
  onClose,
  writing,
}: {
  editor: Editor;
  writing: boolean;
  onClose?: () => void;
  onOpen: (id: string) => void;
}) => (
  <>
    {(writing || editor.syncStatus) && (
      <p role="status" className="min-h-[1lh] text-xs text-stone-500">
        {editor.syncStatus}
      </p>
    )}
    {editor.error && (
      <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
        {editor.error}
      </p>
    )}
    <LoadActions editor={editor} onClose={onClose} />
    {editor.conflict && (
      <JournalConflictActions key={editor.draft?.editId} editor={editor} onOpen={onOpen} />
    )}
    {!editor.draft && !editor.error && <p role="status">Loading entry…</p>}
  </>
);

export const FeedbackStatus = ({
  analysis,
  retry,
  current,
}: {
  current: JournalAnalysis | null | undefined;
  analysis: ReturnType<typeof useJournalAnalysis>;
  retry: () => void;
}) => {
  if (analysis.error)
    return (
      <p role="alert" className="text-sm text-rose-700">
        Could not load feedback.{' '}
        <button type="button" className="underline" onClick={retry}>
          Retry
        </button>
      </p>
    );
  if (current?.status === 'failed')
    return (
      <p role="alert" className="text-sm text-rose-700">
        {current.error} Submit again to retry.
      </p>
    );
  return null;
};
