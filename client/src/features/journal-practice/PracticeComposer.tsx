import { useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { SendHorizontal, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import JournalWritingField from '../journal/JournalWritingField';
import { usePracticeDraft } from './practiceDraft';

function converting(event: KeyboardEvent<HTMLTextAreaElement>) {
  return event.nativeEvent.isComposing || event.keyCode === 229 || event.defaultPrevented;
}

// A fallback for IMEs which send compositionend just before the confirming keydown.
const conversionGraceMs = 55;

function submits(event: KeyboardEvent<HTMLTextAreaElement>, lastConversion: number) {
  if (event.key !== 'Enter' || event.shiftKey) return false;
  // A repeat or IME confirmation must not insert an extra newline either.
  event.preventDefault();
  return !event.repeat && performance.now() - lastConversion > conversionGraceMs;
}

function usePracticeKeys(send: () => void, cancel?: () => void) {
  const composing = useRef(false);
  const lastConversion = useRef(-Infinity);
  function submit() {
    if (!composing.current) send();
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composing.current || converting(event)) return;
    if (event.key === 'Escape') cancel?.();
    if (submits(event, lastConversion.current)) submit();
  }
  return {
    submit,
    events: {
      onKeyDown,
      onKeyUp: (event: KeyboardEvent<HTMLTextAreaElement>) => {
        // A second, deliberate Return can send immediately after confirmation.
        if (event.key === 'Enter') lastConversion.current = -Infinity;
      },
      onCompositionStart: () => {
        composing.current = true;
      },
      onCompositionEnd: () => {
        composing.current = false;
        lastConversion.current = performance.now();
      },
    },
  };
}

const SendButton = ({ message, busy }: { message: boolean; busy: boolean }) => {
  const reduced = useReducedMotion();
  return (
    <motion.button
      type="submit"
      aria-label={message ? 'Send message' : 'Send answer'}
      disabled={busy}
      onMouseDown={(event) => event.preventDefault()}
      className="practice-send grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#407936] text-white hover:brightness-95"
      initial={reduced ? false : { scale: 0.72, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <SendHorizontal
        aria-hidden="true"
        size={23}
        fill="currentColor"
        strokeWidth={1.5}
        className="[&_path+path]:stroke-[#407936]"
      />
    </motion.button>
  );
};

function useSubmit(
  draft: ReturnType<typeof usePracticeDraft>,
  busy: boolean,
  onSend: (text: string) => Promise<boolean>
) {
  const sending = useRef(false);
  const empty = !draft.text.trim();
  const submit = async () => {
    if (empty || busy) return;
    if (sending.current) return;
    sending.current = true;
    try {
      if (await onSend(draft.text)) draft.setText('');
    } finally {
      sending.current = false;
    }
  };
  return { empty, submit };
}

const PracticeComposer = ({
  ownerId,
  sessionId,
  step,
  message,
  busy,
  onSend,
  onCancel,
  fieldRef,
}: {
  fieldRef?: RefObject<HTMLTextAreaElement>;
  ownerId: string;
  sessionId: string;
  step: string;
  message: boolean;
  busy: boolean;
  onSend: (text: string) => Promise<boolean>;
  onCancel?: () => void;
}) => {
  const draft = usePracticeDraft(ownerId, sessionId, step);
  const ownField = useRef<HTMLTextAreaElement>(null);
  const field = fieldRef ?? ownField;
  const { empty, submit } = useSubmit(draft, busy, onSend);
  useLayoutEffect(() => {
    if (message) field.current?.focus({ preventScroll: true });
  }, [message, field]);
  const keys = usePracticeKeys(() => {
    submit().catch(() => undefined);
  }, onCancel);
  return (
    <form
      className="practice-composer flex min-h-[79px] items-end gap-[9px] border-t border-[#dfdfd2] bg-[#f3f2e9] px-[max(15px,calc((100%_-_930px)/2))] pb-[17px] pt-[13px] max-[341px]:px-2 [.dark_&]:border-[#485348] [.dark_&]:bg-[#242a29]"
      onSubmit={(event) => {
        event.preventDefault();
        keys.submit();
      }}
    >
      {onCancel && (
        <button
          type="button"
          className="-ml-2 grid h-12 w-11 shrink-0 place-items-center text-[#507044] [.dark_&]:text-[#badaad]"
          onClick={onCancel}
          aria-label="Cancel message"
          disabled={busy}
        >
          <X size={22} aria-hidden="true" />
        </button>
      )}
      <div className="min-w-0 flex-1 rounded-[25px] border border-[#c8d2bc] bg-white px-[15px] py-[9px] text-[#39582d] shadow-sm focus-within:border-[#407936] focus-within:ring-2 focus-within:ring-[#487b341b] [.dark_&]:border-[#73866a] [.dark_&]:bg-[#2b3c2b] [.dark_&]:text-[#d5e8c7]">
        <JournalWritingField
          aria-label={message ? 'Message your tutor' : 'Your answer'}
          fieldRef={field}
          className="practice-reply !leading-[1.4] [line-break:strict] [&>*]:max-h-[5.6em] [&>.journal-writing-field-size]:overflow-hidden [&>textarea]:!overflow-y-auto [&>textarea]:[scrollbar-width:thin] [&>textarea::placeholder]:font-normal [&>textarea::placeholder]:text-[#7c8577] [.dark_&>textarea::placeholder]:text-[#b6c7ac]"
          value={draft.text}
          onChange={(event) => draft.setText(event.target.value)}
          {...keys.events}
          rows={1}
          maxLength={3000}
          readOnly={busy}
          lang="ja"
          enterKeyHint="send"
          spellCheck={false}
          placeholder={message ? '先生にメッセージ…' : '返事を書く…'}
        />
      </div>
      {!empty && <SendButton message={message} busy={busy} />}
    </form>
  );
};
export default PracticeComposer;
