import clsx from 'clsx';
import { motion } from 'framer-motion';
import { replyTiming } from './replyTiming';
import type { ReplyMotion } from './useReplyMotion';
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

const pop = {
  initial: { opacity: 0, scale: 0.68 },
  animate: { opacity: 1, scale: [0.68, 1.08, 1] },
  transition: {
    duration: replyTiming.reaction / 1000,
    times: [0, 0.65, 1],
    ease: 'easeOut' as const,
  },
};
export const AnswerReaction = ({
  reaction,
  fresh,
  archived,
}: {
  reaction: Reaction;
  fresh: boolean;
  archived?: boolean;
}) => (
  <motion.span
    {...(fresh ? pop : { initial: false as const })}
    id={archived ? undefined : reaction.id}
    role="status"
    className={clsx(
      'absolute -bottom-[21px] left-[9px] z-[1] grid h-[41px] w-[41px] scroll-mt-[clamp(calc(4.5rem+84px),30vh,12rem)] max-[366px]:scroll-mt-[clamp(calc(4.5rem+84px),33vh,14rem)] place-items-center',
      'rounded-full border border-[#7499c2] bg-[color:var(--practice-blue)] shadow-[0_2px_4px_#3c526511]',
      '[.dark_&]:border-[#8db1d7]'
    )}
  >
    <span className="sr-only">Correct</span>
    <span
      aria-hidden="true"
      className="font-['Apple_Color_Emoji','Segoe_UI_Emoji','Noto_Color_Emoji',sans-serif] text-[22px] leading-none"
    >
      {reaction.emoji}
    </span>
  </motion.span>
);

const TutorIntroduction = ({ note, question }: { note: string; question: string }) => (
  <>
    <p className="practice-speech !mb-2.5 border-b border-[#c6d9ee] pb-2.5 [.dark_&]:border-[#536f8d]">
      {note}
    </p>
    {!/^now try this one\b/i.test(question.trimStart()) && (
      <p className="practice-speech">Now try this one.</p>
    )}
  </>
);

const Speech = ({
  turn,
  introduction,
  archived,
}: {
  turn: PracticeTurn;
  introduction?: string;
  archived?: boolean;
}) => (
  <>
    {introduction && <TutorIntroduction note={introduction} question={turn.text} />}
    <p
      {...(!archived && turn.kind === 'correct' && { role: 'status', id: turn.id })}
      className={turn.role === 'learner' ? 'practice-answer' : 'practice-speech'}
    >
      {turn.role === 'learner' ? <Answer turn={turn} /> : <JournalRuby text={turn.text} />}
    </p>
    <PracticeBlocks blocks={turn.blocks} />
  </>
);

function pending(role: PracticeTurn['role'], text = ''): PracticeTurn {
  return { id: `waiting-${role}`, role, kind: 'pending', text, blocks: [], segments: [] };
}

type Rows = ReturnType<typeof transcriptRows>;

function hasDelivery(rows: Rows, live: ReplyMotion) {
  const last = rows.at(-1)?.turn;
  return last?.role === 'tutor' && last.id === live.latestId;
}

function prepareRows(rows: Rows, live: ReplyMotion) {
  const delivered = hasDelivery(rows, live);
  if (delivered && !live.started) rows.pop();
  if (live.pendingText) rows.push({ turn: pending('learner', live.pendingText) });
  return delivered;
}

function incomingReply(live: ReplyMotion | undefined, rows: Rows) {
  if (!live) return undefined;
  const delivered = prepareRows(rows, live);
  if (!live.started) return undefined;
  if (delivered) return live;
  if (!live.waiting) return undefined;
  rows.push({ turn: pending('tutor') });
  return live;
}

function visibleReaction(reaction?: Reaction, live?: ReplyMotion) {
  if (reaction?.id === live?.receiptId) return live?.reacted ? reaction : undefined;
  return reaction;
}

function outgoingRows(turns: PracticeTurn[], outgoing: NonNullable<ReplyMotion['outgoing']>) {
  const rows = transcriptRows(turns.slice(0, outgoing.count));
  rows.push({ turn: pending('learner', outgoing.text) });
  return rows;
}

function displayRows(turns: PracticeTurn[], complete?: boolean, live?: ReplyMotion) {
  const outgoing = live?.outgoing;
  const rows = outgoing ? outgoingRows(turns, outgoing) : transcriptRows(turns, complete);
  const incoming = outgoing ? undefined : incomingReply(live, rows);
  // Turns append within a topic. Keep each speaker's seat (and loaded portrait) when
  // the pending answer, dots and standalone note become the real transcript rows.
  return rows.map((row, position) => {
    const last = position === rows.length - 1;
    return {
      ...row,
      reaction: visibleReaction(row.reaction, live),
      slot: `${row.turn.role}-${position}`,
      incoming: last ? incoming : undefined,
      outgoing: Boolean(outgoing) && last,
    };
  });
}

const PracticeTranscript = ({
  turns,
  portraits,
  complete,
  live,
  archived,
}: {
  turns: PracticeTurn[];
  portraits: PracticePortraits;
  complete?: boolean;
  live?: ReplyMotion;
  archived?: boolean;
}) => (
  <div className={archived ? 'practice-history' : 'practice-transcript'}>
    {displayRows(turns, complete, live).map(
      ({ slot, turn, reaction, introduction, incoming, outgoing }) => (
        <PracticeBubble
          key={slot}
          speaker={turn.role}
          portraits={portraits}
          incoming={incoming}
          outgoing={outgoing}
          reacted={Boolean(reaction)}
        >
          <Speech turn={turn} introduction={introduction} archived={archived} />
          {reaction && (
            <AnswerReaction
              reaction={reaction}
              fresh={reaction.id === live?.receiptId}
              archived={archived}
            />
          )}
        </PracticeBubble>
      )
    )}
  </div>
);
export default PracticeTranscript;
