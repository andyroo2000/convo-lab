import { Link } from 'react-router-dom';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import PracticeTranscript from './PracticeTranscript';
import PracticeTeaching from './PracticeTeaching';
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

const PracticeHeader = ({ session, workflow }: Pick<Props, 'session' | 'workflow'>) => {
  const { phase } = session.state;
  return (
    <header className="practice-heading">
      <h1>{phase === 'topics' ? 'Journal practice' : 'Exercises'}</h1>
      {phase !== 'topics' && (
        <button
          type="button"
          className="practice-text-button"
          disabled={workflow.busy}
          onClick={() => {
            workflow.send('finish').catch(() => undefined);
          }}
        >
          Finish for now
        </button>
      )}
    </header>
  );
};
const PracticePhase = ({ session, workflow, portraits }: Props) => {
  const { phase, lesson } = session.state;
  if (phase === 'complete')
    return <PracticeComplete session={session} workflow={workflow} portraits={portraits} />;
  return (
    <>
      <PracticeHeader session={session} workflow={workflow} />
      {phase === 'topics' && session.state.topicsReady && (
        <PracticeTopics
          topics={session.state.topics}
          busy={workflow.busy}
          onSelect={(topicIds) => {
            workflow.send('select', { topicIds }).catch(() => undefined);
          }}
        />
      )}
      {phase === 'explanation' && lesson && (
        <PracticeTeaching teaching={lesson.teaching} portraits={portraits} />
      )}
    </>
  );
};
export default PracticePhase;
