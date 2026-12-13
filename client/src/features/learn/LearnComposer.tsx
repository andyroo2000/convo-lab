import { useLayoutEffect, useRef } from 'react';
import ChatComposer, { type ChatControls } from '../journal-practice/ChatComposer';
import useLearnDraft from './useLearnDraft';
import type { LearnAction } from './types';

interface Props extends Pick<ChatControls, 'busy' | 'fieldRef'> {
  storageKey: string;
  busyLabel?: string;
  sending?: boolean;
  suggestYes?: boolean;
  onSend: (action: LearnAction, text?: string) => Promise<unknown>;
}

const labels = { input: 'Your reply', send: 'Send' };

function useSuggestedReply(fieldRef: ChatControls['fieldRef'], key?: string) {
  const localField = useRef<HTMLTextAreaElement>(null);
  const field = fieldRef ?? localField;
  useLayoutEffect(() => {
    const input = field.current;
    if (!input || !key) return undefined;
    // Preserve focus elsewhere. A first click can collapse the initial selection.
    const select = () => input.setSelectionRange(0, input.value.length);
    const keepSelection = (event: MouseEvent) => {
      if (document.activeElement === input) event.preventDefault();
    };
    select();
    input.addEventListener('mousedown', keepSelection, { once: true });
    input.addEventListener('click', select, { once: true });
    return () => {
      input.removeEventListener('mousedown', keepSelection);
      input.removeEventListener('click', select);
    };
  }, [field, key]);
  return field;
}

const LearnComposer = ({
  storageKey,
  fieldRef,
  busy,
  busyLabel,
  sending,
  suggestYes,
  onSend,
}: Props) => {
  const draft = useLearnDraft(storageKey, suggestYes);
  const hidden = sending || (busy && draft.suggested);
  const field = useSuggestedReply(fieldRef, draft.suggested && !hidden ? storageKey : undefined);
  return (
    <ChatComposer
      fieldRef={field}
      value={hidden ? '' : draft.text}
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
