import { useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import JournalHighlight from '../journal/JournalHighlight';
import JournalRuby from '../journal/JournalRuby';
import type { JournalTutor } from '../journal/journalTutor';
import PracticeBubble from '../journal-practice/PracticeBubble';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';
import { WorkbookPrompt } from './LearnLessonContent';
import LearnTeaching from './LearnTeaching';
import LearnTutorCard from './LearnTutorCard';
import type { LearnTurn } from './types';

interface TranscriptProps {
  turns: LearnTurn[];
  stepKey: string;
  tutor?: JournalTutor;
}

interface Delivery {
  pending?: string;
  typing?: boolean;
  reveal?: boolean;
}

const replyLabels = {
  answer: 'Your annotated answer',
  clarify: 'Your question',
  acknowledge: 'Your reply',
};

function anchoredSegments(turn: LearnTurn) {
  let offset = 0;
  return turn.segments.map((segment) => {
    const key = `${turn.id}:${offset}`;
    // A correction may insert a missing word without replacing any characters.
    offset += Math.max(segment.text.length, 1);
    return { key, segment };
  });
}

const LearnerReply = ({ turn }: { turn: LearnTurn | string }) => {
  if (typeof turn === 'string') return <div className="practice-answer">{turn}</div>;
  const annotated = turn.kind === 'answer' && turn.segments.length > 0;
  const hasEdits = turn.segments.some(({ kind }) => kind === 'correction' || kind === 'optional');
  return (
    <>
      <div className="practice-answer" role="group" aria-label={replyLabels[turn.kind]}>
        {annotated
          ? anchoredSegments(turn).map(({ key, segment }) => (
              <JournalHighlight key={key} segment={segment} />
            ))
          : turn.text}
      </div>
      {hasEdits && <p className="mt-2 text-sm">Tap a highlight to explore the edit.</p>}
    </>
  );
};

const EarlierPrompt = ({ turn, tutor }: { turn: LearnTurn; tutor?: JournalTutor }) => {
  if (!turn.prompt) return null;
  return turn.stepKey.startsWith('exercise:') ? (
    <WorkbookPrompt prompt={turn.prompt} tutor={tutor} />
  ) : (
    <LearnTeaching prompt={turn.prompt} tutor={tutor} />
  );
};

export const LearnExchange = ({
  turn,
  showPrompt = false,
  tutor,
  intro,
  outgoing,
}: {
  turn: LearnTurn | string;
  showPrompt?: boolean;
  tutor?: JournalTutor;
  intro?: LessonIntro;
  outgoing?: boolean;
}) => {
  const pending = typeof turn === 'string';
  return (
    <article tabIndex={-1}>
      {showPrompt && !pending && <EarlierPrompt turn={turn} tutor={tutor} />}
      <PracticeBubble speaker="learner" portraits={{}} outgoing={outgoing}>
        <LearnerReply turn={turn} />
      </PracticeBubble>
      <LearnTutorCard tutor={tutor} intro={intro}>
        {!pending && (
          <p className="practice-speech">
            <JournalRuby text={turn.message} />
          </p>
        )}
      </LearnTutorCard>
    </article>
  );
};

export const LearnHistory = ({ turns, stepKey, tutor }: TranscriptProps) => {
  const [open, setOpen] = useState(false);
  const previous = turns.filter((turn) => turn.stepKey !== stepKey);
  if (!previous.length) return null;
  return (
    <details
      className="mb-6 border-b border-[#cad0c9] pb-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer py-2 text-sm font-medium text-[#407936] [.dark_&]:text-[#badaad]">
        Earlier questions and feedback
      </summary>
      {open &&
        previous.map((turn, index) => (
          <LearnExchange
            key={turn.id}
            turn={turn}
            tutor={tutor}
            showPrompt={turn.stepKey !== previous[index - 1]?.stepKey}
          />
        ))}
    </details>
  );
};

function replyPhase({ typing, reveal }: Delivery, pending: boolean): LessonIntro {
  if (typing) return reveal && !pending ? 'revealing' : 'typing';
  return pending ? 'reading' : 'settled';
}

const LearnTranscript = ({ turns, stepKey, tutor, ...delivery }: TranscriptProps & Delivery) => {
  const reduced = useReducedMotion();
  const current = turns.filter((turn) => turn.stepKey === stepKey);
  const { pending } = delivery;
  const rows = pending === undefined ? current : [...current, pending];
  // The server ID isn't known at send time. Anchor each exchange to its predecessor
  // so the same tutor bubble can expand from dots to text when the request resolves.
  return (
    <div
      className="learn-transcript practice-transcript"
      aria-live={reduced ? 'polite' : undefined}
    >
      {rows.map((turn, index) => (
        <LearnExchange
          key={`${stepKey}:${current[index - 1]?.id ?? 'start'}`}
          turn={turn}
          tutor={tutor}
          outgoing={typeof turn === 'string' && !reduced}
          intro={
            index === rows.length - 1 ? replyPhase(delivery, pending !== undefined) : 'settled'
          }
        />
      ))}
    </div>
  );
};

export default LearnTranscript;
