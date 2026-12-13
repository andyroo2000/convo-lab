import { tutorAvatar, type JournalTutor } from '../journal/journalTutor';
import PointBridge from '../journal-practice/PointBridge';
import type useLearnReply from './useLearnReply';
import type useLearnStepFocus from './useLearnStepFocus';
import type { LearnStep } from './useLearnStepFocus';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';
import { LearnQuestion } from './LearnLessonContent';
import LearnTranscript, { LearnExchange } from './LearnTranscript';
import LearnTutorCard from './LearnTutorCard';
import type { PresentedTurn } from './learnFeedback';
import type { LearnLesson, LearnSession } from './types';

interface Props {
  session: LearnSession;
  lesson: LearnLesson;
  tutor?: JournalTutor;
  narrator?: string;
  flow: ReturnType<typeof useLearnStepFocus>;
  reply: ReturnType<typeof useLearnReply>;
}

function groupTurns(turns: PresentedTurn[]) {
  const groups = new Map<string, PresentedTurn[]>();
  turns.forEach((turn) => {
    const rows = groups.get(turn.stepKey) ?? [];
    rows.push(turn);
    groups.set(turn.stepKey, rows);
  });
  return groups;
}

function transition(
  step: LearnStep,
  prior: LearnStep | undefined,
  groups: ReturnType<typeof groupTurns>,
  { tutor, intro }: { tutor?: JournalTutor; intro?: LessonIntro }
) {
  if (!prior) return null;
  const last = groups.get(prior.key)?.at(-1);
  if (last?.bridge && last.nextStepKey === step.key) {
    return (
      <LearnTutorCard tutor={tutor} intro={intro}>
        <p className="practice-speech">{last.bridge}</p>
      </LearnTutorCard>
    );
  }
  if (step.bridgeFrom !== prior.key) return null;
  return <PointBridge portraits={{ tutor: tutor && tutorAvatar(tutor) }} intro={intro} />;
}

const LearnLessonConversation = ({ session, lesson, tutor, narrator, flow, reply }: Props) => {
  const { current, steps, intro, feedbackId } = flow;
  const guided = session.stepIndex !== undefined;
  const { motion, turns } = reply;
  const { pendingText, paused, reveal } = motion ?? {};
  const groups = groupTurns(turns);
  const previous = Array.from(steps.values()).filter((step) => step.key !== current.key);
  return (
    <>
      {previous.map((step, index) => (
        <div key={step.key}>
          {transition(step, previous[index - 1], groups, { tutor })}
          <LearnQuestion session={step} lesson={lesson} tutor={tutor} guided={guided} historical />
          {groups.get(step.key)?.map((turn) => (
            <LearnExchange
              key={turn.id}
              turn={turn}
              tutor={tutor}
              narrator={narrator}
              feedbackRef={turn.id === feedbackId ? flow.feedbackRef : undefined}
            />
          ))}
        </div>
      ))}
      <div key={current.key} ref={intro.ref} className="scroll-mt-[164px]">
        {transition(current, previous.at(-1), groups, { tutor, intro: intro.bridge })}
        <div id="learn-current-step">
          <LearnQuestion
            session={session}
            lesson={lesson}
            tutor={tutor}
            guided={guided}
            intro={intro.question}
            notes={intro.notes}
          />
        </div>
      </div>
      <LearnTranscript
        turns={turns}
        followUp={reply.followUp}
        stepKey={current.key}
        tutor={tutor}
        narrator={narrator}
        pending={pendingText ?? undefined}
        typing={reply.typing}
        paused={paused}
        reveal={reveal}
      />
    </>
  );
};
export default LearnLessonConversation;
