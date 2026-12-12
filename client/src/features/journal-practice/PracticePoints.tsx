import type { Conversation } from './practiceHistory';
import type usePointIntro from './usePointIntro';
import type { PracticePortraits } from './PracticeBubble';
import PointBridge from './PointBridge';
import PracticeTeaching from './PracticeTeaching';
import PracticeTranscript from './PracticeTranscript';

type Props = {
  session: Conversation;
  portraits: PracticePortraits;
  intro: ReturnType<typeof usePointIntro>;
};

const PracticePoints = ({ session, portraits, intro }: Props) => {
  const { history = [], state } = session;
  const count = state.topicIds.length;
  const showDots = session.busy && intro.notes === 'typing';
  const reserveAction = ['typing', 'revealing'].includes(intro.question);
  const label = (index: number) => `Point ${index + 1} of ${count}`;
  return (
    <>
      {history.map(({ topicIndex, lesson, turns }, index) => (
        <div key={topicIndex}>
          {index > 0 && <PointBridge portraits={portraits} />}
          {lesson && (
            <PracticeTeaching
              portraits={portraits}
              teaching={lesson.teaching}
              intro="settled"
              position={label(topicIndex)}
            />
          )}
          <PracticeTranscript turns={turns} portraits={portraits} archived />
        </div>
      ))}
      <div ref={intro.ref} key={state.topicIndex} className="scroll-mt-[164px]">
        {history.length > 0 && <PointBridge portraits={portraits} intro={intro.bridge} />}
        {(state.lesson || showDots) && (
          <PracticeTeaching
            portraits={portraits}
            teaching={state.lesson?.teaching}
            intro={intro.question}
            notes={intro.notes}
            position={label(state.topicIndex)}
          />
        )}
        {/* Include the inline Start exercise row in the scroll measurement before it mounts. */}
        {reserveAction && <div aria-hidden="true" className="h-[79px]" />}
      </div>
    </>
  );
};
export default PracticePoints;
