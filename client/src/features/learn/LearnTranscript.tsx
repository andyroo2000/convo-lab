import type { RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import JournalHighlight from '../journal/JournalHighlight';
import JournalRuby from '../journal/JournalRuby';
import type { JournalTutor } from '../journal/journalTutor';
import PracticeBubble from '../journal-practice/PracticeBubble';
import { AnswerReaction } from '../journal-practice/PracticeTranscript';
import type { PresentedTurn } from './learnFeedback';
import type usePointIntro from '../journal-practice/usePointIntro';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';
import LearnTutorCard from './LearnTutorCard';
import type { LearnTurn } from './types';

interface TranscriptProps {
  turns: PresentedTurn[];
  followUp?: ReturnType<typeof usePointIntro>;
  stepKey: string;
  tutor?: JournalTutor;
  narrator?: string;
}

interface Delivery {
  pending?: string;
  typing?: boolean;
  paused?: boolean;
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

type InvitationProps = {
  turn: PresentedTurn;
  tutor?: JournalTutor;
  intro?: LessonIntro;
  followUp?: TranscriptProps['followUp'];
};

const Invitation = ({ turn, tutor, intro, followUp }: InvitationProps) => {
  if (!turn.invitation) return null;
  return (
    <div ref={followUp?.ref} className="scroll-mt-[164px]">
      <LearnTutorCard
        tutor={tutor}
        intro={turn.kind === 'acknowledge' ? intro : followUp?.question}
      >
        <p className="practice-speech">{turn.invitation}</p>
      </LearnTutorCard>
    </div>
  );
};

export const LearnExchange = ({
  turn,
  tutor,
  narrator,
  intro,
  outgoing,
  feedbackRef,
  followUp,
}: {
  turn: PresentedTurn | string;
  tutor?: JournalTutor;
  narrator?: string;
  intro?: LessonIntro;
  outgoing?: boolean;
  feedbackRef?: RefObject<HTMLParagraphElement>;
  followUp?: TranscriptProps['followUp'];
}) => {
  const pending = typeof turn === 'string';
  const reaction = pending ? undefined : turn.reaction;
  return (
    <article tabIndex={-1}>
      <PracticeBubble
        speaker="learner"
        portraits={{ narrator }}
        outgoing={outgoing}
        reacted={Boolean(reaction)}
      >
        <LearnerReply turn={turn} />
        {reaction && <AnswerReaction reaction={reaction} fresh={reaction.fresh} />}
      </PracticeBubble>
      {(pending || turn.kind !== 'acknowledge') && (
        <LearnTutorCard tutor={tutor} intro={intro}>
          {!pending && (
            <p className="practice-speech scroll-mt-[180px]" ref={feedbackRef}>
              <JournalRuby text={turn.message} />
            </p>
          )}
        </LearnTutorCard>
      )}
      {!pending && <Invitation turn={turn} tutor={tutor} intro={intro} followUp={followUp} />}
    </article>
  );
};

function replyPhase({ typing, paused, reveal }: Delivery, pending: boolean): LessonIntro {
  if (paused) return 'paused';
  if (typing) return reveal && !pending ? 'revealing' : 'typing';
  return pending || reveal === false ? 'reading' : 'settled';
}

const LearnTranscript = ({
  turns,
  stepKey,
  tutor,
  narrator,
  followUp,
  ...delivery
}: TranscriptProps & Delivery) => {
  const reduced = useReducedMotion();
  const current = turns.filter((turn) => turn.stepKey === stepKey);
  const { pending } = delivery;
  const rows = pending === undefined ? current : [...current, pending];
  // The server ID isn't known at send time. Anchor each exchange to its predecessor
  // so the portraits stay in place when the request resolves.
  return (
    <div
      className="learn-transcript practice-transcript"
      aria-live={reduced ? 'polite' : undefined}
    >
      {rows.map((turn, index) => (
        <LearnExchange
          key={`${stepKey}:${current[index - 1]?.id ?? 'start'}`}
          turn={turn}
          followUp={index === rows.length - 1 ? followUp : undefined}
          tutor={tutor}
          narrator={narrator}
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
