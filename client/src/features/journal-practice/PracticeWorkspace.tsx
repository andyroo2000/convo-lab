import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import PracticeBubble from './PracticeBubble';
import PracticePhase from './PracticePhase';
import PracticeInteraction from './PracticeInteraction';
import PracticeTranscript from './PracticeTranscript';
import usePracticeSession from './usePracticeSession';
import usePracticePortraits from './usePracticePortraits';
import type { PracticeSession } from './types';
import './practice.css';

type Workflow = ReturnType<typeof usePracticeSession>;
function useTranscriptScroll(turns: PracticeSession['state']['turns']) {
  const end = useRef<HTMLDivElement>(null);
  const latest = turns[turns.length - 1];
  const receipt = latest?.kind === 'question' ? turns[turns.length - 2] : latest;
  const receiptId = receipt?.kind === 'correct' ? receipt.id : undefined;
  useEffect(() => {
    if (receiptId) {
      document.getElementById(receiptId)?.scrollIntoView({ block: 'start' });
    } else if (turns.length) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [turns.length, receiptId]);
  return end;
}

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
  const end = useTranscriptScroll(turns);
  return (
    <>
      <PracticePhase session={session} workflow={workflow} portraits={portraits} />
      {phase !== 'complete' && <PracticeTranscript turns={turns} portraits={portraits} />}
      {session.pendingText && (
        <PracticeBubble portraits={portraits} speaker="learner">
          <p className="practice-answer">{session.pendingText}</p>
        </PracticeBubble>
      )}
      <PracticeInteraction
        ownerId={ownerId}
        session={session}
        workflow={workflow}
        portraits={portraits}
      />
      <div ref={end} />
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
      {workflow.session?.busy && (
        <p role="status" className="practice-status">
          {workflow.session.pendingText
            ? 'Your tutor is reading your reply…'
            : 'Your tutor is preparing your practice…'}
        </p>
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
