import { useId } from 'react';
import JournalKeyboardDialog from '../journal/JournalKeyboardDialog';
import useJournalModal from '../journal/useJournalModal';
import { LearnReference } from './LearnLessonContent';
import type { LearnLesson } from './types';
import '../journal/journalDraftActions.css';

export type LessonPanel = { kind: 'keyboard' | 'restart' | 'reference'; opener: HTMLElement };
type Props = {
  panel: LessonPanel;
  lesson: LearnLesson;
  busy: boolean;
  onClose: () => void;
  onRestart: () => void;
};
const LessonDialog = ({ panel, lesson, busy, onClose, onRestart }: Props) => {
  const dialog = useJournalModal();
  const id = useId();
  const restart = panel.kind === 'restart';
  return (
    <dialog
      className="journal-entry-dialog [.dark_&]:bg-[#242a29] [.dark_&]:text-[#ecdfcf]"
      ref={dialog}
      aria-labelledby={id}
      onCancel={onClose}
    >
      <h2 className="journal-entry-dialog-heading" id={id}>
        {restart ? 'Start this lesson over?' : 'Quick reference'}
      </h2>
      {restart ? (
        <p>This clears the saved answers, drafts and feedback for this lesson.</p>
      ) : (
        <LearnReference lesson={lesson} />
      )}
      <div className="journal-entry-dialog-actions">
        <button type="button" className="journal-entry-dialog-cancel" onClick={onClose}>
          {restart ? 'Keep my progress' : 'Close'}
        </button>
        {restart && (
          <button
            type="button"
            className="journal-delete-confirm"
            disabled={busy}
            onClick={() => {
              onClose();
              onRestart();
            }}
          >
            Start over
          </button>
        )}
      </div>
    </dialog>
  );
};
export const LearnDialog = ({ panel, onClose, ...props }: Props) =>
  panel.kind === 'keyboard' ? (
    <JournalKeyboardDialog opener={panel.opener} onClose={onClose} />
  ) : (
    <LessonDialog {...props} panel={panel} onClose={onClose} />
  );

export const LearnSessionFeedback = ({
  busy,
  error,
  savingProgress,
  onReload,
}: {
  busy: boolean;
  error: Error | null;
  savingProgress?: boolean;
  onReload: () => void;
}) => (
  <>
    {error && (
      <div role="alert" className="practice-error !m-0 px-3 py-2">
        <p>{error.message}</p>
        <p>Your draft is still here. Try again or reload to check your progress.</p>
        <button type="button" className="practice-text-button" onClick={onReload}>
          Reload lesson
        </button>
      </div>
    )}
    {busy && (
      <p role="status" className="sr-only">
        {savingProgress ? 'Saving progress…' : 'Your tutor is reading your reply…'}
      </p>
    )}
  </>
);
