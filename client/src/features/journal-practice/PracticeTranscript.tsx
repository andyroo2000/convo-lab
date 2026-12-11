import clsx from 'clsx';
import { transcriptRows, type Reaction } from './practiceReactions';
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

const AnswerReaction = ({ reaction }: { reaction: Reaction }) => (
  <span
    id={reaction.id}
    role="status"
    className={clsx(
      'absolute -bottom-[21px] left-[9px] z-[1] grid h-[41px] w-[41px] scroll-mt-[min(12rem,30vh)] max-[366px]:scroll-mt-[min(14rem,33vh)] place-items-center',
      'rounded-full border border-[#7499c2] bg-[color:var(--practice-blue)] shadow-[0_2px_4px_#3c526511]',
      '[.dark_&]:border-[#8db1d7] motion-safe:animate-fadeIn'
    )}
  >
    <span className="sr-only">Correct</span>
    <span
      aria-hidden="true"
      className="font-['Apple_Color_Emoji','Segoe_UI_Emoji','Noto_Color_Emoji',sans-serif] text-[22px] leading-none"
    >
      {reaction.emoji}
    </span>
  </span>
);

const TutorIntroduction = ({ note, question }: { note: string; question: string }) => (
  <>
    <p className="practice-speech !mb-2.5 border-b border-[#c6d9ee] pb-2.5 !text-xl !font-medium !leading-snug [.dark_&]:border-[#536f8d]">
      {note}
    </p>
    {!/^now try this one\b/i.test(question.trimStart()) && (
      <p className="practice-speech !text-xl !font-medium">Now try this one.</p>
    )}
  </>
);

const PracticeTranscript = ({
  turns,
  portraits,
  complete,
}: {
  turns: PracticeTurn[];
  portraits: PracticePortraits;
  complete?: boolean;
}) => (
  <div className="practice-transcript">
    {transcriptRows(turns, complete).map(({ turn, reaction, introduction }) => (
      <PracticeBubble
        key={turn.id}
        speaker={turn.role}
        portraits={portraits}
        reacted={Boolean(reaction)}
      >
        {introduction && <TutorIntroduction note={introduction} question={turn.text} />}
        <p
          role={turn.kind === 'correct' ? 'status' : undefined}
          id={turn.kind === 'correct' ? turn.id : undefined}
          className={turn.role === 'learner' ? 'practice-answer' : 'practice-speech'}
        >
          {turn.role === 'learner' ? <Answer turn={turn} /> : <JournalRuby text={turn.text} />}
        </p>
        <PracticeBlocks blocks={turn.blocks} />
        {reaction && <AnswerReaction reaction={reaction} />}
      </PracticeBubble>
    ))}
  </div>
);
export default PracticeTranscript;
