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
}: {
  ownerId: string;
  session: PracticeSession;
  workflow: Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'send'>;
  message: boolean;
  setMessage: (value: boolean) => void;
}) => {
  const { phase } = session.state;
  const step = draftStep(session, message);
  const busy = workflow.busy || Boolean(session.error);
  const reply = async (text: string) => {
    const result = await workflow.send(message ? 'message' : 'answer', { text });
    if (result) setMessage(false);
    return Boolean(result);
  };
  if (phase !== 'exercise' && !message) {
    return (
      <PracticeControls
        phase={phase}
        busy={busy}
        send={(action) => {
          workflow.send(action).catch(() => undefined);
        }}
        onMessage={() => setMessage(true)}
      />
    );
  }
  return (
    <PracticeComposer
      key={`${session.id}:${step}`}
      ownerId={ownerId}
      sessionId={session.id}
      step={step}
      message={message}
      busy={busy}
      onSend={reply}
      onCancel={message ? () => setMessage(false) : undefined}
    />
  );
};
export default PracticeInteraction;
