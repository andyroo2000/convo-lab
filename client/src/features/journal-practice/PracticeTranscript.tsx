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
const PracticeTranscript = ({
  turns,
  portraits,
}: {
  turns: PracticeTurn[];
  portraits: PracticePortraits;
}) => (
  <div className="practice-transcript">
    {turns.map((turn) => (
      <PracticeBubble key={turn.id} speaker={turn.role} portraits={portraits}>
        <p
          role={turn.kind === 'correct' ? 'status' : undefined}
          id={turn.kind === 'correct' ? turn.id : undefined}
          className={turn.role === 'learner' ? 'practice-answer' : 'practice-speech'}
        >
          {turn.role === 'learner' ? <Answer turn={turn} /> : <JournalRuby text={turn.text} />}
        </p>
        <PracticeBlocks blocks={turn.blocks} />
      </PracticeBubble>
    ))}
  </div>
);
export default PracticeTranscript;
