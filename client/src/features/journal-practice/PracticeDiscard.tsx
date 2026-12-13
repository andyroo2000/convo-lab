import { useId } from 'react';
import useJournalModal from '../journal/useJournalModal';
import '../journal/journalEntryDialogs.css';
import type usePracticeExit from './usePracticeExit';

const exitDescription = {
  workbook: 'Moving on will discard your unsent reply to this question.',
  another: 'Starting another question will discard your unsent answer.',
  next: 'Moving to the next point will discard your unsent answer.',
  finish: 'Finishing practice will discard your unsent answer.',
};

export const DiscardAnswer = ({
  action,
  cancel,
  proceed,
}: {
  action: keyof typeof exitDescription;
  cancel: () => void;
  proceed: () => void;
}) => {
  const dialog = useJournalModal();
  const title = useId();
  const description = useId();
  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      aria-describedby={description}
      onCancel={cancel}
      className="journal-entry-dialog [.dark_&]:bg-[#242a29] [.dark_&]:text-[#ecdfcf]"
    >
      <h2 id={title} className="journal-entry-dialog-heading">
        {action === 'workbook' ? 'Discard this reply?' : 'Discard this answer?'}
      </h2>
      <p id={description}>{exitDescription[action]}</p>
      <div className="journal-entry-dialog-actions">
        <button type="button" className="journal-entry-dialog-cancel" onClick={cancel}>
          Keep writing
        </button>
        <button type="button" className="journal-delete-confirm" onClick={proceed}>
          {action === 'workbook' ? 'Discard reply' : 'Discard answer'}
        </button>
      </div>
    </dialog>
  );
};

const PracticeDiscard = ({ exit }: { exit: ReturnType<typeof usePracticeExit> }) => {
  if (!exit.active) return null;
  return <DiscardAnswer action={exit.active.action} cancel={exit.cancel} proceed={exit.confirm} />;
};

export default PracticeDiscard;
