import { Link } from 'react-router-dom';
import JournalOverflow from '../journal/JournalOverflow';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import PracticeTranscript from './PracticeTranscript';
import PracticeTeaching from './PracticeTeaching';
import PracticePreparing from './PracticePreparing';
import hasNextPoint, { canSkipPoint } from './practiceProgress';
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

type HeaderProps = Pick<Props, 'session' | 'workflow'> & { askTutor?: () => void };
const PracticeOptions = ({ session, workflow, askTutor }: HeaderProps) => {
  const skip = canSkipPoint(session.state);
  if (!askTutor || workflow.busy) return <span className="h-10 w-10" aria-hidden="true" />;
  return (
    <JournalOverflow label="Practice options">
      <button type="button" className="journal-menu-item" onClick={askTutor}>
        Ask your tutor
      </button>
      {skip && (
        <button
          type="button"
          className="journal-menu-item"
          onClick={() => {
            workflow.send('next').catch(() => undefined);
          }}
        >
          Skip to next point
        </button>
      )}
    </JournalOverflow>
  );
};
const PracticeHeader = ({ session, workflow, askTutor }: HeaderProps) => {
  const { phase } = session.state;
  const finishInDock = phase === 'feedback' && !hasNextPoint(session.state);
  return (
    <header className="practice-heading !gap-2 max-[380px]:!pl-2">
      <h1 className="max-[380px]:!text-[32px]">
        {phase === 'topics' ? 'Journal practice' : 'Exercises'}
      </h1>
      <div className="flex items-center gap-1">
        {phase !== 'topics' && !finishInDock && (
          <button
            type="button"
            className="practice-text-button"
            disabled={workflow.busy || Boolean(session.error)}
            onClick={() => {
              workflow.send('finish').catch(() => undefined);
            }}
          >
            Finish for now
          </button>
        )}
        {phase !== 'topics' && (
          <PracticeOptions session={session} workflow={workflow} askTutor={askTutor} />
        )}
      </div>
    </header>
  );
};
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
  return (
    <>
      <PracticeHeader session={session} workflow={workflow} askTutor={askTutor} />
      {phase !== 'topics' && preparing && <PracticePreparing avatar={portraits.tutor} />}
      {phase === 'topics' && (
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
      )}
      {phase === 'explanation' && lesson && (
        <PracticeTeaching teaching={lesson.teaching} portraits={portraits} intro={intro} />
      )}
    </>
  );
};
export default PracticePhase;
