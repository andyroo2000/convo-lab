import ChatComposer, { type ChatControls } from '../journal-practice/ChatComposer';
import useLearnDraft from './useLearnDraft';
import type { LearnAction } from './types';

interface Props extends Pick<ChatControls, 'busy' | 'fieldRef'> {
  storageKey: string;
  busyLabel?: string;
  sending?: boolean;
  onSend: (action: LearnAction, text?: string) => Promise<unknown>;
}

const labels = { input: 'Your reply', send: 'Send' };

const LearnComposer = ({ storageKey, fieldRef, busy, busyLabel, sending, onSend }: Props) => {
  const draft = useLearnDraft(storageKey);
  return (
    <ChatComposer
      fieldRef={fieldRef}
      value={sending ? '' : draft.text}
      onChange={draft.setText}
      labels={labels}
      busy={busy}
      busyLabel={busyLabel}
      onSend={async (text) => {
        await onSend('message', text);
        draft.clearSent(text);
      }}
    />
  );
};

export default LearnComposer;
