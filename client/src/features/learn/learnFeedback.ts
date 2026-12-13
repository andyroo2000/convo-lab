import { reactionPicker, variedPicker, type Reaction } from '../journal-practice/practiceReactions';
import type { LearnAction, LearnTurn } from './types';

const praise = [
  'That’s right!',
  'Exactly!',
  'Yep, you’ve got it.',
  'Spot on!',
  'That works!',
  'You got it!',
];
const firstPractice = [
  'Would you like to practice this point?',
  'Want to try it in a sentence?',
  'How about a little practice with this one?',
  'Would you like to give this a try?',
  'Want to try using it yourself?',
];
const morePractice = [
  'Shall we do another one?',
  'Want to try one more?',
  'Would you like to keep going with this pattern?',
  'How about one more?',
  'Want a little more practice with this one?',
  'Shall we try it in a different situation?',
  'Would you like another go at this?',
];
const transitions = [
  'Let’s look at the next point.',
  'Okay, let’s move on.',
  'Here’s the next one.',
  'Let’s see how the next one works.',
];

function cycle(lines: string[]) {
  let index = 0;
  return () => {
    const line = lines[index % lines.length];
    index += 1;
    return line;
  };
}

export type PresentedTurn = LearnTurn & {
  reaction?: Reaction & { fresh: boolean };
  invitation?: string;
  bridge?: string;
};

type Delivery = { receiptId?: string; reacted: boolean };

function respond(
  turn: PresentedTurn,
  pick: ReturnType<typeof reactionPicker>,
  praiseLine: string,
  live?: Delivery
) {
  const reaction = pick(turn.id);
  const fresh = turn.id === live?.receiptId;
  const affirmed =
    /^(?:that['’]s (?:right|correct)|exactly|yep|correct|right|yes|nice work|well done|you got it|that works)\b/i;
  return {
    ...turn,
    reaction: !fresh || live?.reacted ? { ...reaction, fresh } : undefined,
    message: affirmed.test(turn.message.trim())
      ? turn.message
      : `${praiseLine} ${turn.message}`.trim(),
    // Let the explanation finish before the tutor asks about the next exercise.
    invitation: fresh ? undefined : turn.invitation,
  };
}

// Replay the same wording on reload. Each kind of question has an independent rotation.
export function presentFeedback(turns: LearnTurn[], live?: Delivery) {
  const pick = reactionPicker();
  const nextPraise = cycle(praise);
  const invite = { start: cycle(firstPractice), more: variedPicker(morePractice) };
  const bridge = cycle(transitions);
  return turns.map((saved): PresentedTurn => {
    const turn: PresentedTurn = { ...saved };
    if (turn.practiceOffer) turn.invitation = invite[turn.practiceOffer](turn.id);
    if (turn.nextStepKey?.startsWith('check:')) turn.bridge = bridge();
    if (turn.correct && turn.kind === 'answer') return respond(turn, pick, nextPraise(), live);
    return turn;
  });
}

const accept = new Set([
  'yes',
  'yes please',
  'yeah',
  'yep',
  'y',
  'sure',
  'ok',
  'okay',
  'one more',
  'another',
  'more',
  'はい',
  'はい お願いします',
  'はい おねがいします',
  'はい もう一問',
  'もう一問お願いします',
  'うん',
  'お願いします',
  'おねがいします',
  'もう一問',
  'もう一回',
  'やってみたい',
]);
const decline = new Set([
  'no',
  'no thanks',
  'no thank you',
  'nope',
  'n',
  'skip',
  'next',
  'next point',
  'move on',
  'いいえ',
  'いいえ 結構です',
  '次に進んでください',
  '次',
  '次へ',
  '次に進む',
  '結構です',
  'もういいです',
]);

// Only whole replies to an open invitation are choices. “Yes, but why?” is a question.
export function practiceReply(text: string): LearnAction {
  const choice = text
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[,、]/g, ' ')
    .replace(/[.!。]+$/u, '')
    .trim()
    .replace(/\s+/g, ' ');
  if (accept.has(choice)) return 'practice';
  return decline.has(choice) ? 'skipPractice' : 'message';
}
