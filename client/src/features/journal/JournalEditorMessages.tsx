import JournalConflictActions from './JournalConflictActions';
import type useJournalEditor from './useJournalEditor';
import type useJournalAnalysis from './useJournalAnalysis';
import type { JournalAnalysis } from './types';

type Editor = ReturnType<typeof useJournalEditor>;

export const EditorMessages = ({
  editor,
  onOpen,
  writing,
}: {
  editor: Editor;
  writing: boolean;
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
