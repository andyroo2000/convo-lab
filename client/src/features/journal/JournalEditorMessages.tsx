import type useJournalEditor from './useJournalEditor';
import type useJournalAnalysis from './useJournalAnalysis';
import type { JournalAnalysis } from './types';

type Editor = ReturnType<typeof useJournalEditor>;

const LoadActions = ({ editor, onClose }: { editor: Editor; onClose?: () => void }) => (
  <>
    {' '}
    {!editor.draft && editor.error && (
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-secondary" onClick={editor.retryLoad}>
          Retry
        </button>
        {onClose && (
          <button type="button" className="btn-secondary" onClick={onClose}>
            Back to Contents
          </button>
        )}
      </div>
    )}
  </>
);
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
      <div className="space-y-2 text-sm">
        {!editor.error && <p>You can keep your writing as a new entry.</p>}
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const copy = editor.copyAsNew();
            if (copy) onOpen(copy.id);
          }}
        >
          Save my writing as a new entry
        </button>
      </div>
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
