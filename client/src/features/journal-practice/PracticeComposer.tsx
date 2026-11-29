import type { KeyboardEvent } from 'react';
import JournalWritingField from '../journal/JournalWritingField';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import { usePracticeDraft } from './practiceDraft';

function submitsReply(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.nativeEvent.isComposing || event.keyCode === 229) return false;
  return event.key === 'Enter' && !event.shiftKey && !event.defaultPrevented;
}

const ComposerActions = ({
  busy,
  empty,
  message,
  onCancel,
}: {
  busy: boolean;
  empty: boolean;
  message: boolean;
  onCancel?: () => void;
}) => (
  <div className="practice-compose-actions">
    {onCancel && (
      <button type="button" className="practice-text-button" disabled={busy} onClick={onCancel}>
        Cancel
      </button>
    )}
    <button type="submit" className="practice-primary" disabled={busy || empty}>
      {message ? 'Send message' : 'Submit answer'}
    </button>
  </div>
);

const PracticeComposer = ({
  ownerId,
  sessionId,
  step,
  portraits,
  busy,
  message,
  onSend,
  onCancel,
}: {
  ownerId: string;
  sessionId: string;
  step: string;
  portraits: PracticePortraits;
  busy: boolean;
  message: boolean;
  onSend: (text: string) => Promise<boolean>;
  onCancel?: () => void;
}) => {
  const draft = usePracticeDraft(ownerId, sessionId, step);
  const submit = async () => {
    if (!draft.text.trim() || busy) return;
    if (await onSend(draft.text)) draft.setText('');
  };
  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!submitsReply(event)) return;
    event.preventDefault();
    submit().catch(() => undefined);
  };
  return (
    <PracticeBubble speaker="learner" portraits={portraits}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit().catch(() => undefined);
        }}
      >
        <JournalWritingField
          aria-label={message ? 'Your message' : 'Your answer'}
          className="practice-reply"
          value={draft.text}
          onChange={(event) => draft.setText(event.target.value)}
          onKeyDown={keyDown}
          rows={1}
          maxLength={3000}
          readOnly={busy}
          placeholder="返事を書く…"
          lang="ja"
        />
        <ComposerActions
          busy={busy}
          empty={!draft.text.trim()}
          message={message}
          onCancel={onCancel}
        />
      </form>
    </PracticeBubble>
  );
};
export default PracticeComposer;
