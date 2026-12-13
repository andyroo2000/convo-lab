import type { PracticeTurn } from './types';

const reactions = ['💕', '😊', '✨', '💮', '👏', '🌸', '💚', '🙌', '🎉', '❤️'];

function fnvStep(value: number, byte: number) {
  // eslint-disable-next-line no-bitwise -- FNV-1a XOR and unsigned 32-bit wrap.
  return Math.imul(value ^ byte, 16777619) >>> 0;
}

// Share the native clients' FNV-1a selection so replaying a transcript never reshuffles it.
export function variedPicker(bank: string[]) {
  let recent: string[] = [];
  return (id: string) => {
    const hash = new TextEncoder().encode(id).reduce(fnvStep, 2166136261);
    const choices = bank.filter((line) => !recent.includes(line));
    const selected = choices[hash % choices.length];
    recent = [...recent.slice(-1), selected];
    return selected;
  };
}

function reinforcement(turn: PracticeTurn) {
  const note = turn.reinforcement?.trim() ?? '';
  if (!note || /^that['’]s right\b/i.test(note)) return note;
  const prefix = /^\p{Lu}/u.test(note) ? 'That’s right.' : 'That’s right,';
  return `${prefix} ${note}`;
}

export type Reaction = { id: string; emoji: string };

export function reactionPicker() {
  const pick = variedPicker(reactions);
  return (id: string): Reaction => ({ id, emoji: pick(id) });
}

type TranscriptRow = { turn: PracticeTurn; reaction?: Reaction; introduction?: string };

function pairedReceipt(turn: PracticeTurn, previous?: PracticeTurn) {
  const correct = turn.role === 'tutor' && turn.kind === 'correct';
  const answer = previous?.role === 'learner' && previous.kind === 'answer';
  return correct && answer;
}

function canIntroduce(receipt: PracticeTurn, next?: PracticeTurn) {
  const question = next?.role === 'tutor' && next.kind === 'question';
  return question && !receipt.blocks.length;
}

function closingRows(rows: TranscriptRow[], last?: PracticeTurn) {
  // Finish retains the full transcript. Only a closing approval belongs on the end screen.
  if (last?.kind !== 'correct') return [];
  const answer = rows.findIndex((row) => row.reaction?.id === last.id);
  return answer < 0 ? [] : rows.slice(answer);
}

export function transcriptRows(turns: PracticeTurn[], complete = false) {
  const rows: TranscriptRow[] = [];
  const pick = reactionPicker();
  let introduction: string | undefined;
  turns.forEach((turn, index) => {
    if (!pairedReceipt(turn, turns[index - 1])) {
      rows.push({ turn, introduction });
      introduction = undefined;
      return;
    }

    rows[rows.length - 1].reaction = pick(turn.id);

    const note = reinforcement(turn);
    if (canIntroduce(turn, turns[index + 1])) {
      introduction = note;
    } else if (note || turn.blocks.length) {
      // Keep the tutor's explanation available even before a follow-up arrives.
      rows.push({ turn: { ...turn, kind: 'feedback', text: note } });
    }
  });
  return complete ? closingRows(rows, turns[turns.length - 1]) : rows;
}
