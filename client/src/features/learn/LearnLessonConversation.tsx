import type { JournalTutor } from '../journal/journalTutor';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';
import type useLearnReply from './useLearnReply';
import { LearnQuestion } from './LearnLessonContent';
import LearnTranscript, { LearnHistory } from './LearnTranscript';
import type { LearnLesson, LearnSession } from './types';
import learnStepKey from './learnStepKey';

interface Props {
  session: LearnSession;
  lesson: LearnLesson;
  tutor?: JournalTutor;
  intro: LessonIntro;
  reply: ReturnType<typeof useLearnReply>;
}

const LearnLessonConversation = ({ session, lesson, tutor, intro, reply }: Props) => {
  const stepKey = learnStepKey(session.state);
  const { motion, turns } = reply;
  const pending = motion?.pendingText ?? undefined;
  return (
    <>
      <LearnHistory key={stepKey} turns={turns} stepKey={stepKey} tutor={tutor} />
      <div id="learn-current-step" className="scroll-mt-[164px]">
        <LearnQuestion session={session} lesson={lesson} tutor={tutor} intro={intro} />
      </div>
      <LearnTranscript
        turns={turns}
        stepKey={stepKey}
        tutor={tutor}
        pending={pending}
        typing={reply.typing}
        reveal={motion?.reveal}
      />
    </>
  );
};
export default LearnLessonConversation;
