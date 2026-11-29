import { saveKeyboardMode } from './journalKeyboardPreference';

const messages: Record<string, string> = {
  loading: 'Preparing Japanese input…',
  recovering: 'Reconnecting Japanese input… You can keep typing with your device keyboard.',
  error: 'Japanese input is unavailable. You can keep typing with your device keyboard.',
};

const JournalKeyboardStatus = ({ state, retry }: { state: string; retry: () => void }) => (
  <div className="journal-keyboard-status" role="status">
    <span>{messages[state] ?? messages.loading}</span>
    {state === 'error' && (
      <button type="button" onClick={retry}>
        Try again
      </button>
    )}
    <button type="button" onClick={() => saveKeyboardMode('device')}>
      Use my keyboard
    </button>
  </div>
);
export default JournalKeyboardStatus;
