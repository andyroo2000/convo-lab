import type { PracticeAction, PracticeSession } from './types';

const choice =
  'practice-secondary !min-h-11 !border-[#7b9d6b] !px-[15px] !py-2 !text-sm whitespace-nowrap max-[381px]:!px-[10px] max-[381px]:!text-[13px] max-[341px]:!px-[7px] max-[310px]:!text-xs';

const PracticeControls = ({
  phase,
  busy,
  send,
  onMessage,
}: {
  phase: PracticeSession['state']['phase'];
  busy: boolean;
  send: (action: PracticeAction) => void;
  onMessage: () => void;
}) => (
  <div className="practice-actions !m-0 min-h-[79px] justify-center !gap-2.5 px-1 pb-[17px] pt-[13px] max-[341px]:!gap-1.5">
    {phase === 'explanation' && (
      <button
        type="button"
        className="practice-primary !min-h-11 !px-3 !py-2 !text-sm"
        disabled={busy}
        onClick={() => send('ready')}
      >
        I understand
      </button>
    )}
    {phase === 'feedback' && (
      <button type="button" className={choice} disabled={busy} onClick={() => send('next')}>
        Let’s move on
      </button>
    )}
    <button type="button" className={choice} disabled={busy} onClick={onMessage}>
      Say something else
    </button>
  </div>
);
export default PracticeControls;
