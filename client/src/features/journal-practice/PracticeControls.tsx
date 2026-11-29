import type { PracticeAction, PracticeSession } from './types';

const PracticeControls = ({
  phase,
  hasReviewedMatch,
  busy,
  send,
  onMessage,
}: {
  phase: PracticeSession['state']['phase'];
  hasReviewedMatch: boolean;
  busy: boolean;
  send: (action: PracticeAction) => void;
  onMessage: () => void;
}) => (
  <div className="practice-actions">
    {phase === 'explanation' && (
      <button
        type="button"
        className="practice-primary"
        disabled={busy}
        onClick={() => send('ready')}
      >
        I understand
      </button>
    )}
    {phase === 'feedback' && (
      <button
        type="button"
        className="practice-primary"
        disabled={busy}
        onClick={() => send('another')}
      >
        Another example, please
      </button>
    )}
    {(phase === 'feedback' || (phase === 'exercise' && hasReviewedMatch)) && (
      <button
        type="button"
        className="practice-secondary"
        disabled={busy}
        onClick={() => send('next')}
      >
        Let’s move on
      </button>
    )}
    <button type="button" className="practice-secondary" disabled={busy} onClick={onMessage}>
      Say something else
    </button>
  </div>
);
export default PracticeControls;
