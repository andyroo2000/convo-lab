import { tutorAvatar, type JournalTutor } from '../journal/journalTutor';
import PointBridge from '../journal-practice/PointBridge';
import type useLearnReply from './useLearnReply';
import type useLearnStepFocus from './useLearnStepFocus';
import { LearnQuestion } from './LearnLessonContent';
import LearnTranscript, { LearnExchange } from './LearnTranscript';
import type { LearnLesson, LearnSession, LearnTurn } from './types';

interface Props {
  session: LearnSession;
  lesson: LearnLesson;
  tutor?: JournalTutor;
  narrator?: string;
  flow: ReturnType<typeof useLearnStepFocus>;
  reply: ReturnType<typeof useLearnReply>;
}

function groupTurns(turns: LearnTurn[]) {
  const groups = new Map<string, LearnTurn[]>();
  turns.forEach((turn) => {
    const rows = groups.get(turn.stepKey) ?? [];
    rows.push(turn);
    groups.set(turn.stepKey, rows);
  });
  return groups;
}

const LearnLessonConversation = ({ session, lesson, tutor, narrator, flow, reply }: Props) => {
  const { current, steps, intro, feedbackId } = flow;
  const guided = session.stepIndex !== undefined;
  const { motion, turns } = reply;
  const { pendingText, paused, reveal } = motion ?? {};
  const groups = groupTurns(turns);
  const previous = Array.from(steps.values()).filter((step) => step.key !== current.key);
  const portraits = { tutor: tutor && tutorAvatar(tutor) };
  return (
    <>
      {previous.map((step, index) => (
        <div key={step.key}>
          {step.bridgeFrom && previous[index - 1]?.key === step.bridgeFrom && (
            <PointBridge portraits={portraits} />
          )}
          <LearnQuestion session={step} lesson={lesson} tutor={tutor} guided={guided} historical />
          {groups.get(step.key)?.map((turn) => (
            <LearnExchange
              key={turn.id}
              turn={turn}
              tutor={tutor}
              narrator={narrator}
              feedbackRef={turn.id === feedbackId ? intro.ref : undefined}
            />
          ))}
        </div>
      ))}
      <div key={current.key} ref={feedbackId ? undefined : intro.ref} className="scroll-mt-[164px]">
        {current.bridgeFrom && <PointBridge portraits={portraits} intro={intro.bridge} />}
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
