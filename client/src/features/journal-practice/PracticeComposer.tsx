import ChatComposer, { type ChatControls } from './ChatComposer';
import { usePracticeDraft } from './practiceDraft';

const PracticeComposer = ({
  ownerId,
  sessionId,
  step,
  message,
  onSend,
  ...controls
}: ChatControls & {
  ownerId: string;
  sessionId: string;
  step: string;
  message: boolean;
  onSend: (text: string) => Promise<boolean>;
}) => {
  const draft = usePracticeDraft(ownerId, sessionId, step);
  const labels = message
    ? { input: 'Message your tutor', send: 'Send message', placeholder: '先生にメッセージ…' }
    : { input: 'Your answer', send: 'Send answer' };
  return (
    <ChatComposer
      {...controls}
      value={draft.text}
      onChange={draft.setText}
      labels={labels}
      focusOnOpen={message}
      onSend={async (text) => {
        if (await onSend(text)) draft.setText('');
      }}
    />
  );
};

export default PracticeComposer;
