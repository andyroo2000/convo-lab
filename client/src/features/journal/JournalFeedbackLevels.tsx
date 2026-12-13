import { Check } from 'lucide-react';
import { feedbackLabels, type FeedbackLevel } from './journalTutor';

const levels: { id: FeedbackLevel; description: string }[] = [
  { id: 'gentle', description: 'Fix mistakes and leave my phrasing alone.' },
  { id: 'balanced', description: 'Fix mistakes and suggest useful alternatives.' },
  { id: 'thorough', description: 'Also flag subtle differences in tone and flow.' },
];

interface Props {
  selected: FeedbackLevel;
  disabled: boolean;
  onSelect: (level: FeedbackLevel) => void;
}

const JournalFeedbackLevels = ({ selected, disabled, onSelect }: Props) => (
  <div className="mt-4 border-t border-[#d5dccb] pt-4">
    <fieldset disabled={disabled}>
      <legend className="mb-2 font-sans text-[11px] font-semibold uppercase tracking-widest text-[#63715f]">
        Feedback for new entries
      </legend>
      <div className="divide-y divide-[#d5dccb] rounded-2xl border border-[#d5dccb] bg-[#fffef9]">
        {levels.map(({ id, description }) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            onClick={() => {
              if (selected !== id) onSelect(id);
            }}
            className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left leading-tight first:rounded-t-2xl last:rounded-b-2xl enabled:hover:bg-[#f5f5eb] aria-pressed:bg-[#edf3e6] aria-pressed:text-[#287438] aria-pressed:enabled:hover:bg-[#edf3e6]"
          >
            <span>
              <span className="font-semibold">{feedbackLabels[id]}</span>
              <span className="mt-1 block font-sans text-[13px] leading-snug text-[#63715f]">
                {description}
              </span>
            </span>
            {selected === id ? (
              <Check
                aria-hidden="true"
                size={21}
                strokeWidth={3}
                className="shrink-0 rounded-full bg-[#398b47] p-0.5 text-white"
              />
            ) : (
              <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[#c1d0ba]" />
            )}
          </button>
        ))}
      </div>
    </fieldset>
  </div>
);

export default JournalFeedbackLevels;
