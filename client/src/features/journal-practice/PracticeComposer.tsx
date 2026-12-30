import ChatComposer, { type ChatControls } from './ChatComposer';
import { usePracticeDraft } from './practiceDraft';

const PracticeComposer = ({
  ownerId,
  sessionId,
  step,
  replayedAnswer,
  message,
  onSend,
  waiting,
  ...controls
}: ChatControls & {
  ownerId: string;
  sessionId: string;
  step: string;
  replayedAnswer?: string;
  message: boolean;
  waiting?: boolean;
  onSend: (text: string) => Promise<boolean>;
}) => {
  const draft = usePracticeDraft(ownerId, sessionId, step, replayedAnswer);
  const labels = message
    ? { input: 'Message your tutor', send: 'Send message', placeholder: '先生にメッセージ…' }
    : { input: 'Your answer', send: 'Send answer' };
  return (
    <>
      {draft.text && !waiting && (
        <p className="text-xs text-center" role={draft.failed ? 'alert' : undefined}>
          {draft.failed
            ? 'Can’t save here. Copy your text before leaving.'
            : 'Unsent practice text stays in this tab only. Copy it before closing.'}
        </p>
      )}
      <ChatComposer
        {...controls}
        busy={controls.busy || Boolean(waiting)}
        value={waiting ? '' : draft.text}
        onChange={draft.setText}
        labels={labels}
        focusOnOpen={message}
        onSend={async (text) => {
          if (await onSend(text)) draft.clearSent(text);
        }}
      />
    </>
  );
};

export default PracticeComposer;
