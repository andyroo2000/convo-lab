import type { RefObject } from 'react';
import PracticeComposer from './PracticeComposer';
import PracticeControls from './PracticeControls';
import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';

import { draftStep } from './practiceDraft';

const PracticeInteraction = ({
  ownerId,
  session,
  workflow,
  message,
  setMessage,
  answerField,
  replayedAnswer,
  waiting = false,
}: {
  waiting?: boolean;
  replayedAnswer?: string;
  answerField?: RefObject<HTMLTextAreaElement>;
  ownerId: string;
  session: PracticeSession;
  workflow: Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'send'>;
  message: boolean;
  setMessage: (value: boolean) => void;
}) => {
  const busy = workflow.busy || Boolean(session.error);
  const reply = async (text: string) => {
    const result = await workflow.send(message ? 'message' : 'answer', { text });
    if (result) setMessage(false);
    return Boolean(result);
  };
  if (session.state.phase === 'explanation' && !message) {
    return (
      <PracticeControls
        busy={busy}
        send={(action) => {
          workflow.send(action).catch(() => undefined);
        }}
      />
    );
  }
  const step = draftStep(session, message);
  return (
    <PracticeComposer
      ownerId={ownerId}
      sessionId={session.id}
      step={step}
      replayedAnswer={replayedAnswer}
      fieldRef={message ? undefined : answerField}
      message={message}
      waiting={waiting}
      busy={busy}
      onSend={reply}
      onCancel={message ? () => setMessage(false) : undefined}
    />
  );
};
export default PracticeInteraction;
