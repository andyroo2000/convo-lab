import { useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, UserRound } from 'lucide-react';
import JournalHelp from './JournalHelp';
import useDialogDismissal from '../../hooks/useDialogDismissal';
import JournalTutorPicker from './JournalTutorPicker';
import { feedbackForNewEntries, feedbackLabels, getTutorPreferences } from './journalTutor';
import JournalKeyboardSetting from './JournalKeyboardSetting';
import './journalEntryDialogs.css';
import './journalChoicePicker.css';

const TutorSummary = ({ ownerId }: { ownerId: string }) => {
  const preferences = useQuery({
    queryKey: ['journal-tutor', ownerId],
    queryFn: getTutorPreferences,
    retry: false,
  });
  const current = preferences.data?.data;
  if (!current) return null;
  const tutor = current.tutors.find(({ id }) => id === current.selectedId);
  return (
    <span className="mt-1 block font-sans text-xs font-normal text-[#63715f]">
      {tutor && `${tutor.name} · `}
      {feedbackLabels[feedbackForNewEntries(current)]}
    </span>
  );
};

const JournalPreferences = ({
  ownerId,
  appearance,
}: {
  ownerId: string;
  appearance: ReactNode;
}) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const summaryId = useId();
  const [choosing, setChoosing] = useState(false);
  const client = useQueryClient();
  const openDialog = useDialogDismissal(dialog);
  const openPreferences = (item: HTMLButtonElement) => {
    // The menu item lives in a portal. Let its account toggle close the menu
    // and restore focus to that visible toggle when the dialog is dismissed.
    const account = item
      .closest('nav')
      ?.querySelector<HTMLButtonElement>('.journal-account-trigger[aria-expanded="true"]');
    account?.click();
    setChoosing(true);
    openDialog(account ?? item);
  };
  const close = () => {
    dialog.current?.close();
    setChoosing(false);
  };
  return (
    <section aria-label="Journal settings" className="journal-account-preferences">
      <h2>Journal</h2>
      {appearance}
      <JournalKeyboardSetting />
      <button
        type="button"
        className="journal-menu-item"
        aria-label="Tutor preferences"
        aria-describedby={summaryId}
        aria-haspopup="dialog"
        onClick={(event) => openPreferences(event.currentTarget)}
      >
        <UserRound size={18} aria-hidden="true" />
        <span className="flex-1">
          Tutor preferences
          <span id={summaryId}>
            <TutorSummary ownerId={ownerId} />
          </span>
        </span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      <JournalHelp />
      {createPortal(
        <dialog
          ref={dialog}
          className="journal-entry-dialog journal-choice-dialog max-sm:!mb-0 max-sm:!w-full max-sm:!rounded-b-none max-sm:!rounded-t-3xl max-sm:!border-0 max-sm:!pt-3 max-sm:!pb-[max(24px,env(safe-area-inset-bottom))]"
          aria-label="Tutor preferences"
          onCancel={(event) => {
            if (client.isMutating({ mutationKey: ['journal-tutor', ownerId] }))
              event.preventDefault();
          }}
          onClose={() => setChoosing(false)}
        >
          {choosing && (
            <JournalTutorPicker
              ownerId={ownerId}
              onClose={close}
              onSelected={() => {
                client
                  .invalidateQueries({ queryKey: ['journal-question', ownerId] })
                  .catch(() => undefined);
              }}
            />
          )}
        </dialog>,
        document.body
      )}
    </section>
  );
};
export default JournalPreferences;
