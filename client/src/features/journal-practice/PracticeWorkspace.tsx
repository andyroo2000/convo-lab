import { Link } from 'react-router-dom';
import useReplyMotion from './useReplyMotion';
import useReplyScroll from './useReplyScroll';
import PracticeBubble from './PracticeBubble';
import PracticePhase from './PracticePhase';
import PracticeInteraction from './PracticeInteraction';
import PracticeTranscript from './PracticeTranscript';
import usePracticeSession from './usePracticeSession';
import usePracticePortraits from './usePracticePortraits';
import type { PracticeSession } from './types';
import './practice.css';

type Workflow = ReturnType<typeof usePracticeSession>;
const ReplyStatus = ({ pending, quiet }: { pending: string | null; quiet: boolean }) => (
  <p role="status" className={quiet ? 'sr-only' : 'practice-status'}>
    {pending ? 'Your tutor is reading your reply…' : 'Your tutor is preparing your practice…'}
  </p>
);

const PracticeContent = ({
  ownerId,
  session,
  workflow,
}: {
  ownerId: string;
  session: PracticeSession;
  workflow: Workflow;
}) => {
  const portraits = usePracticePortraits(ownerId, session);
  const { phase, turns } = session.state;
  const reply = useReplyMotion(session, workflow);
  const live = reply.motion;
  useReplyScroll(turns, reply);
  return (
    <>
      <PracticePhase session={session} workflow={workflow} portraits={portraits} />
      {phase !== 'complete' && (
        <PracticeTranscript turns={turns} portraits={portraits} live={live} />
      )}
      {!live && session.pendingText && (
        <PracticeBubble portraits={portraits} speaker="learner">
          <p className="practice-answer">{session.pendingText}</p>
        </PracticeBubble>
      )}
      <div className={live && (!live.reveal || live.waiting) ? 'hidden' : 'contents'}>
        <PracticeInteraction
          ownerId={ownerId}
          session={session}
          workflow={{ ...workflow, send: reply.send }}
          portraits={portraits}
        />
      </div>
      {session.busy && (
        <ReplyStatus pending={session.pendingText} quiet={Boolean(live && !live.reveal)} />
      )}
      <div ref={reply.end} />
    </>
  );
};
const PracticeWorkspace = ({
  ownerId,
  id,
  entryId,
}: {
  ownerId: string;
  id: string;
  entryId: string;
}) => {
  const workflow = usePracticeSession(ownerId, id);
  return (
    <main className="journal-practice" aria-label="Journal practice">
      <Link className="practice-back" to={`/app/journal/${entryId}`}>
        ← Back to Journal
      </Link>
      {workflow.loading && <p role="status">Loading practice…</p>}
      {workflow.session && (
        <PracticeContent ownerId={ownerId} session={workflow.session} workflow={workflow} />
      )}

      {(workflow.error || workflow.interrupted) && (
        <div role="alert" className="practice-error">
          <p>
            {workflow.error ?? 'Sending was interrupted. Retry to continue with the same response.'}
          </p>
          <button type="button" className="practice-secondary" onClick={workflow.retry}>
            Retry
          </button>
          <button
            type="button"
            className="practice-text-button"
            onClick={() => {
              workflow.refresh().catch(() => undefined);
            }}
          >
            Reload practice
          </button>
        </div>
      )}
    </main>
  );
};
export default PracticeWorkspace;
