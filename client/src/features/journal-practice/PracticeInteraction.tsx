import { useState } from 'react';
import PracticeComposer from './PracticeComposer';
import PracticeControls from './PracticeControls';
import type { PracticePortraits } from './PracticeBubble';
import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';

function draftStep(session: PracticeSession, message: boolean) {
  const { turns, topicIndex } = session.state;
  const question = [...turns].reverse().find((turn) => turn.kind === 'question')?.id ?? 'teaching';
  return `${topicIndex}:${question}:${message}`;
}

function canCompose(session: PracticeSession, message: boolean) {
  return !session.pendingText && (message || session.state.phase === 'exercise');
}
const PracticeInteraction = ({
  ownerId,
  session,
  workflow,
  portraits,
}: {
  ownerId: string;
  session: PracticeSession;
  workflow: ReturnType<typeof usePracticeSession>;
  portraits: PracticePortraits;
}) => {
  const [message, setMessage] = useState(false);
  const { phase } = session.state;
  const step = draftStep(session, message);
  const busy = workflow.busy || Boolean(session.error);
  if (!['explanation', 'exercise', 'feedback'].includes(phase)) return null;
  const reply = async (text: string) => {
    const result = await workflow.send(message ? 'message' : 'answer', { text });
    if (result) setMessage(false);
    return Boolean(result);
  };
  const showComposer = canCompose(session, message);
  return (
    <>
      <PracticeControls
        phase={phase}
        hasReviewedMatch={session.state.turns.some((turn) => turn.kind === 'correct')}
        busy={busy}
        send={(action) => {
          workflow.send(action).catch(() => undefined);
        }}
        onMessage={() => setMessage(true)}
      />
      {showComposer && (
        <PracticeComposer
          key={`${session.id}:${step}`}
          ownerId={ownerId}
          sessionId={session.id}
          step={step}
          portraits={portraits}
          message={message}
          busy={busy}
          onSend={reply}
          onCancel={message ? () => setMessage(false) : undefined}
        />
      )}
    </>
  );
};
export default PracticeInteraction;
