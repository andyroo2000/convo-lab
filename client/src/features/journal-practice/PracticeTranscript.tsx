import clsx from 'clsx';
import { ThumbsUp } from 'lucide-react';
import JournalRuby from '../journal/JournalRuby';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import PracticeBlocks from './PracticeBlocks';
import type { PracticeTurn } from './types';

const Answer = ({ turn }: { turn: PracticeTurn }) => {
  if (!turn.segments.length) return <span>{turn.text}</span>;
  let offset = 0;
  const segments = turn.segments.map((segment) => {
    const key = offset;
    offset += segment.text.length;
    return { segment, key };
  });
  return (
    <>
      {segments.map(({ segment, key }) =>
        segment.kind === 'plain' ? (
          <span key={key}>
            <JournalRuby text={segment.reading} />
          </span>
        ) : (
          <mark key={key} className={`practice-highlight practice-highlight--${segment.kind}`}>
            <JournalRuby text={segment.reading} />
          </mark>
        )
      )}
    </>
  );
};

type TranscriptRow = { turn: PracticeTurn; receipt?: PracticeTurn };

function transcriptRows(turns: PracticeTurn[]) {
  const rows: TranscriptRow[] = [];
  turns.forEach((turn, index) => {
    const previous = turns[index - 1];
    const correct = turn.role === 'tutor' && turn.kind === 'correct';
    const answer = previous?.role === 'learner' && previous.kind === 'answer';
    if (correct && answer) {
      rows[rows.length - 1].receipt = turn;
    } else {
      rows.push({ turn });
    }
  });
  return rows;
}

const AnswerReaction = ({ receipt }: { receipt: PracticeTurn }) => {
  const note = receipt.reinforcement?.trim();
  return (
    <div
      id={receipt.id}
      role="status"
      className="scroll-mt-40 text-[#34633d] motion-safe:animate-fadeIn [.dark_&]:text-[#d5e8c7]"
    >
      <span className="sr-only">Correct. </span>
      {note && (
        <p className="mt-3 border-t border-[color:var(--practice-green-line)] pt-2 font-['Crimson_Pro','Noto_Serif_JP',serif] text-xl leading-snug [overflow-wrap:anywhere]">
          {note}
        </p>
      )}
      <PracticeBlocks blocks={receipt.blocks} />
      <span
        className={clsx(
          // Extend 14px past the bubble's 26px desktop / 18px mobile padding.
          'relative -mb-[40px] max-[600px]:-mb-[32px] ml-auto mt-2 flex w-fit max-w-full items-center gap-2',
          'rounded-full border border-[color:var(--practice-green-line)] px-3 py-1 shadow-sm',
          "font-['Noto_Serif_JP',serif] text-base font-semibold",
          'bg-[#fffef9] [.dark_&]:bg-[#242a29]'
        )}
        lang="ja"
      >
        <ThumbsUp size={17} className="shrink-0" aria-hidden="true" />
        いいですね！
      </span>
    </div>
  );
};

const PracticeTranscript = ({
  turns,
  portraits,
}: {
  turns: PracticeTurn[];
  portraits: PracticePortraits;
}) => (
  <div className="practice-transcript">
    {transcriptRows(turns).map(({ turn, receipt }) => (
      <PracticeBubble key={turn.id} speaker={turn.role} portraits={portraits}>
        <p
          role={turn.kind === 'correct' ? 'status' : undefined}
          id={turn.kind === 'correct' ? turn.id : undefined}
          className={turn.role === 'learner' ? 'practice-answer' : 'practice-speech'}
        >
          {turn.role === 'learner' ? <Answer turn={turn} /> : <JournalRuby text={turn.text} />}
        </p>
        <PracticeBlocks blocks={turn.blocks} />
        {receipt && <AnswerReaction receipt={receipt} />}
      </PracticeBubble>
    ))}
  </div>
);
export default PracticeTranscript;
