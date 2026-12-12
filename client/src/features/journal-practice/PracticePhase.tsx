import { Link } from 'react-router-dom';
import PracticeNavigation from './PracticeNavigation';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import PracticeTranscript from './PracticeTranscript';
import PracticeTeaching from './PracticeTeaching';
import PracticePreparing from './PracticePreparing';
import type { LessonIntro } from './usePracticePresentation';
import PracticeTopics from './PracticeTopics';
import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';

type Props = {
  session: PracticeSession;
  workflow: ReturnType<typeof usePracticeSession>;
  portraits: PracticePortraits;
};
const PracticeComplete = ({ session, workflow, portraits }: Props) => (
  <>
    <h1>Practice finished</h1>
    <PracticeTranscript turns={session.state.turns} portraits={portraits} complete />
    <PracticeBubble portraits={portraits}>
      <p className="practice-speech">
        We can stop here. You can come back whenever you’d like to practice more.
      </p>
    </PracticeBubble>
    <div className="practice-actions">
      <Link className="practice-primary" to={`/app/journal/${session.entryId}`}>
        Back to Journal
      </Link>
      <button
        type="button"
        className="practice-secondary"
        disabled={workflow.busy}
        onClick={() => {
          workflow.send('restart').catch(() => undefined);
        }}
      >
        Practice again
      </button>
    </div>
  </>
);

const PracticePhase = ({
  session,
  workflow,
  portraits,
  askTutor,
  intro,
  preparing,
}: Props & { askTutor?: () => void; intro: LessonIntro; preparing: boolean }) => {
  const { phase, lesson } = session.state;
  if (phase === 'complete')
    return <PracticeComplete session={session} workflow={workflow} portraits={portraits} />;
  if (phase === 'topics')
    return (
      <>
        <header className="practice-heading !gap-2 max-[380px]:!pl-2">
          <h1 className="max-[380px]:!text-[32px]">Journal practice</h1>
        </header>
        <PracticeTopics
          topics={session.state.topics}
          avatar={portraits.tutor}
          preparing={preparing}
          finding={!session.state.topicsReady}
          busy={workflow.busy || Boolean(session.error)}
          onSelect={(topicIds) => {
            workflow.send('select', { topicIds }).catch(() => undefined);
          }}
        />
      </>
    );
  return (
    <>
      <PracticeNavigation session={session} workflow={workflow} askTutor={askTutor} />
      {preparing && <PracticePreparing avatar={portraits.tutor} />}
      {phase === 'explanation' && lesson && (
        <PracticeTeaching teaching={lesson.teaching} portraits={portraits} intro={intro} />
      )}
    </>
  );
};
export default PracticePhase;
