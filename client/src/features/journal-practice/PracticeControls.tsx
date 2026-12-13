const PracticeControls = ({ busy, send }: { busy: boolean; send: (action: 'ready') => void }) => (
  <div className="practice-actions !m-0 min-h-[79px] justify-center !gap-2.5 px-1 pb-[17px] pt-[13px]">
    <button
      type="button"
      className="practice-primary !min-h-11 !px-3 !py-2 !text-sm"
      disabled={busy}
      onClick={() => send('ready')}
    >
      Start exercise
    </button>
  </div>
);

export default PracticeControls;
