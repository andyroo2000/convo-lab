import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import JournalAvatar from './JournalAvatar';
import JournalFeedbackLevels from './JournalFeedbackLevels';
import {
  feedbackForNewEntries,
  getTutorPreferences,
  saveTutorPreference,
  tutorAvatar,
  type JournalTutor,
  type TutorPreferences,
} from './journalTutor';
import './journalChoicePicker.css';

interface Props {
  ownerId: string;
  onSelected: () => void;
  onClose?: () => void;
}
function useTutorChoice(ownerId: string, onSelected: () => void) {
  const client = useQueryClient();
  const key = ['journal-tutor', ownerId];
  const preferences = useQuery({
    queryKey: key,
    queryFn: getTutorPreferences,
    retry: false,
    staleTime: 10_000,
  });
  const save = useMutation({
    mutationKey: key,
    networkMode: 'always',
    scope: { id: `journal-tutor:${ownerId}` },
    mutationFn: saveTutorPreference,
    onSuccess: async (value, change) => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, value);
      if ('tutorId' in change) onSelected();
    },
  });
  const retry = () => {
    if (save.error && save.variables) save.mutate(save.variables);
    else preferences.refetch().catch(() => undefined);
  };
  return {
    current: preferences.data?.data,
    loading: preferences.isPending,
    error: preferences.error ?? save.error,
    save,
    retry,
  };
}

const TutorOptions = ({
  current,
  disabled,
  onSelect,
}: {
  current: TutorPreferences;
  disabled: boolean;
  onSelect: (id: JournalTutor['id']) => void;
}) => (
  <div className="journal-choice-options max-sm:!mt-3">
    {current.tutors.map((tutor) => (
      <button
        key={tutor.id}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (current.selectedId !== tutor.id) onSelect(tutor.id);
        }}
        aria-label={`${tutor.name} (${tutor.gender})`}
        aria-pressed={current.selectedId === tutor.id}
        className="journal-choice-option"
      >
        <JournalAvatar src={tutorAvatar(tutor)} alt="" className="journal-choice-avatar" />
        {current.selectedId === tutor.id && (
          <Check size={16} className="journal-choice-check" aria-hidden="true" />
        )}
      </button>
    ))}
  </div>
);

const JournalTutorPicker = ({ ownerId, onSelected, onClose }: Props) => {
  const { current, loading, error, save, retry } = useTutorChoice(ownerId, onSelected);
  const title = onClose ? 'Tutor preferences' : 'Choose your tutor';
  return (
    <section aria-label={title} className="journal-tutor-picker">
      <div className="journal-choice-header relative min-h-11">
        <h3 className="journal-choice-heading max-sm:w-full max-sm:text-center max-sm:!text-2xl">
          {title}
        </h3>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="journal-choice-close max-sm:absolute max-sm:-right-2 max-sm:!bg-transparent"
            aria-label="Close tutor preferences"
            disabled={save.isPending}
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>
      {current && (
        <TutorOptions
          current={current}
          disabled={save.isPending}
          onSelect={(tutorId) => save.mutate({ tutorId })}
        />
      )}
      {onClose && current && (
        <JournalFeedbackLevels
          selected={feedbackForNewEntries(current)}
          disabled={save.isPending}
          onSelect={(feedbackLevel) => save.mutate({ feedbackLevel })}
        />
      )}
      {loading && (
        <p role="status" className="journal-choice-status">
          Loading tutors…
        </p>
      )}
      {save.isPending && (
        <p role="status" className="sr-only">
          Saving preferences…
        </p>
      )}
      {error && (
        <p role="alert" className="journal-choice-error">
          Your preferences could not be saved or loaded.{' '}
          <button type="button" className="underline" onClick={retry}>
            Try again
          </button>
        </p>
      )}
    </section>
  );
};
export default JournalTutorPicker;
