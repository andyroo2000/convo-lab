import { useLayoutEffect, useState, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { LessonIntro } from './usePracticePresentation';
import { replyTiming } from './replyTiming';
import usePointScroll from './usePointScroll';

type Mode = 'point' | 'initial' | 'prompt' | 'static';
type Key = string | number | null;
type Beat = {
  bridge: LessonIntro;
  notes: LessonIntro;
  question: LessonIntro;
  duration: number;
};

const settled: Beat = { bridge: 'settled', notes: 'settled', question: 'settled', duration: 0 };
const prompt: Beat[] = [
  { ...settled, question: 'typing', duration: 1080 },
  { ...settled, question: 'revealing', duration: replyTiming.pop },
];
const reading: Beat = { ...settled, question: 'reading', duration: 450 };
const sequences: Record<Mode, Beat[]> = {
  static: [],
  initial: [reading, ...prompt],
  prompt,
  point: [
    { ...reading, bridge: 'typing', notes: 'reading', duration: 1400 },
    { ...reading, bridge: 'revealing', notes: 'reading', duration: replyTiming.pop },
    { ...reading, notes: 'reading', duration: 330 },
    { ...reading, notes: 'typing', duration: 1750 },
    { ...reading, notes: 'revealing', duration: replyTiming.pop },
    { ...reading, duration: 1080 },
    ...prompt,
  ],
};

function useBeat(key: Key, mode: Mode, waiting: boolean) {
  // Mounts and revisits start settled. A key change starts one sequence, even
  // if an optimistic step is confirmed or its lesson arrives while typing.
  const [cursor, set] = useState({ key, sequence: sequences.static, index: 0 });
  if (cursor.key !== key) set({ key, sequence: sequences[mode], index: 0 });
  const beat = cursor.sequence[cursor.index] ?? settled;
  const holding = waiting && beat.notes === 'revealing';
  useLayoutEffect(() => {
    if (!beat.duration || holding) return undefined;
    const timer = window.setTimeout(() => {
      set((current) => ({ ...current, index: current.index + 1 }));
    }, beat.duration);
    return () => window.clearTimeout(timer);
  }, [cursor, beat, holding]);
  // A slow response should extend the typing beat, never reveal an empty bubble.
  const awaitingLesson = waiting && beat === settled;
  if (holding || awaitingLesson) return { ...reading, notes: 'typing' as const };
  return beat;
}

export default function usePointIntro(
  key: Key,
  mode: Mode,
  waiting = false,
  start?: RefObject<HTMLElement>
) {
  const reduced = useReducedMotion();
  const beat = useBeat(key, reduced ? 'static' : mode, waiting);
  const busy = !reduced && beat !== settled;
  const ref = usePointScroll(key, busy, start);
  return { ...(reduced ? settled : beat), busy, ref };
}
