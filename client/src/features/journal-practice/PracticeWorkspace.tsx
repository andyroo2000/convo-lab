import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PracticeDiscard from './PracticeDiscard';
import usePracticeExit from './usePracticeExit';
import usePracticePresentation from './usePracticePresentation';
import PracticeDock from './PracticeDock';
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

function useFollowUp(session: PracticeSession, view: ReturnType<typeof usePracticePresentation>) {
  const [message, setMessage] = useState(false);
  const askTutor = view.choices && !message ? () => setMessage(true) : undefined;
  const topic = session.state.topicIndex;
  const finished = session.state.phase === 'complete';
  useEffect(() => {
    setMessage(false);
  }, [topic, finished]);
  const showInteraction = view.composer || (message ? view.available : view.choices);
  return { message, setMessage, askTutor, showInteraction };
}

// Keep the first action below its question even when the lesson is taller than the screen.
function actionContainer(phase: PracticeSession['state']['phase'], message: boolean) {
  return phase === 'explanation' && !message ? Fragment : PracticeDock;
}

function composerAvailable(session: PracticeSession) {
  return ['explanation', 'exercise', 'feedback'].includes(session.state.phase);
}

const Recovery = ({
  workflow,
  onMessageSent,
}: {
  workflow: Workflow;
  onMessageSent?: () => void;
}) => {
  if (!workflow.error && !workflow.interrupted) return null;
  return (
    <div role="alert" className="practice-error !m-0 px-3 py-2">
      <p>
        {workflow.error ?? 'Sending was interrupted. Retry to continue with the same response.'}
      </p>
      <button
        type="button"
        className="practice-secondary"
        onClick={() => workflow.retry(onMessageSent)}
      >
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
  );
};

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
  const { turns } = session.state;
  const reply = useReplyMotion(session, workflow);
  const live = reply.motion;
  const view = usePracticePresentation(session, workflow, Boolean(live));
  const exit = usePracticeExit(ownerId, session, reply.send);
  const controls = { ...workflow, send: exit.guarded };
  const { message, setMessage, askTutor, showInteraction } = useFollowUp(session, view);
  const Actions = actionContainer(session.state.phase, message);
  useReplyScroll(turns, reply, message, view.resetScroll);
  return (
    <>
      <PracticeDiscard exit={exit} />
      <PracticePhase
        session={session}
        workflow={controls}
        portraits={portraits}
        askTutor={askTutor}
        intro={view.intro}
        preparing={view.preparing}
      />
      {session.state.phase !== 'complete' && (
        <PracticeTranscript turns={turns} portraits={portraits} live={live} />
      )}
      {session.pendingText && !live && (
        <PracticeBubble portraits={portraits} speaker="learner">
          <p className="practice-answer">{session.pendingText}</p>
        </PracticeBubble>
      )}

      {view.status && (
        <ReplyStatus
          pending={session.pendingText}
          quiet={view.intro.busy || Boolean(live && !live.reveal)}
        />
      )}
      <div ref={reply.end} />
      {composerAvailable(session) ? (
        <Actions>
          <Recovery workflow={workflow} onMessageSent={() => setMessage(false)} />
          {showInteraction && (
            <PracticeInteraction
              replayedAnswer={workflow.replayedAnswer}
              answerField={exit.field}
              ownerId={ownerId}
              session={session}
              workflow={controls}
              waiting={!view.available}
              message={message}
              setMessage={setMessage}
            />
          )}
        </Actions>
      ) : (
        <Recovery workflow={workflow} />
      )}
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
  const lesson = workflow.session && composerAvailable(workflow.session);
  return (
    <main
      className={lesson ? 'journal-practice !pt-[calc(72px-2rem)] !pb-0' : 'journal-practice'}
      aria-label="Journal practice"
    >
      {(!workflow.session || workflow.session.state.phase === 'topics') && (
        <Link className="practice-back" to={`/app/journal/${entryId}`}>
          ← Back to Journal
        </Link>
      )}
      {workflow.loading && <p role="status">Loading practice…</p>}
      {workflow.session && (
        <PracticeContent
          key={id}
          ownerId={ownerId}
          session={workflow.session}
          workflow={workflow}
        />
      )}

      {!workflow.session && <Recovery workflow={workflow} />}
    </main>
  );
};
export default PracticeWorkspace;
