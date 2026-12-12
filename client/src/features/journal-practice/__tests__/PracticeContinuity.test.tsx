import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import continuePractice from '../practiceHistory';
import type { PracticeSession } from '../types';
import usePointIntro from '../usePointIntro';

vi.mock('framer-motion', () => ({ useReducedMotion: () => false }));

const first: PracticeSession = {
  id: 'session',
  entryId: 'entry',
  analysisId: 'analysis',
  replyRevision: 0,
  version: 4,
  busy: false,
  error: null,
  pendingText: null,
  state: {
    phase: 'exercise',
    topics: [],
    topicsReady: true,
    topicIds: ['past', 'obligation', 'order'],
    topicIndex: 0,
    lesson: {
      teaching: { title: 'Past tense', explanation: 'Use た.', examples: [] },
      exercise: { format: 'text', instruction: 'Try it', blocks: [] },
    },
    turns: [
      {
        id: 'question-0',
        role: 'tutor',
        kind: 'question',
        text: 'Try it',
        blocks: [],
        segments: [],
      },
    ],
  },
};
const queued = {
  ...first,
  version: 5,
  busy: true,
  state: { ...first.state, topicIndex: 1, turns: [], lesson: null },
};
const second = { ...first, version: 8, state: { ...first.state, topicIndex: 1 } };

it('keeps one copy through queued, failed, retried and late results, separate from grading', () => {
  const pending = continuePractice(first, queued);
  const failed = continuePractice(pending, { ...queued, version: 6, error: 'Retry', busy: false });
  const retry = continuePractice(failed, { ...queued, version: 7 });
  const loaded = continuePractice(retry, second);
  expect(loaded.history).toEqual([
    { topicIndex: 0, lesson: first.state.lesson, turns: first.state.turns },
  ]);
  expect(loaded.state).toBe(second.state);
  expect(continuePractice(loaded, queued)).toBe(loaded);
  const third = continuePractice(loaded, {
    ...second,
    version: 9,
    state: { ...second.state, topicIndex: 2 },
  });
  expect(third.history?.map(({ topicIndex }) => topicIndex)).toEqual([0, 1]);
});

it('drops previous notes when starting over or changing the entry, revision or selection', () => {
  const current = continuePractice(first, second);
  const next = { ...second, version: 9 };
  const changes: Partial<PracticeSession>[] = [
    { id: 'another' },
    { analysisId: 'new' },
    { replyRevision: 1 },
    { state: { ...second.state, phase: 'topics' } },
    { state: { ...second.state, topicIds: ['order', 'past'] } },
    { state: first.state },
  ];
  changes.forEach((change) => {
    expect(continuePractice(current, { ...next, ...change }).history).toBeUndefined();
  });
});

afterEach(() => {
  vi.useRealTimers();
});

it('holds the second typing pause for a slow lesson, then reveals notes before the question', () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ key, waiting }) => usePointIntro(key, 'point', waiting),
    { initialProps: { key: 0, waiting: false } }
  );
  const tick = () =>
    act(() => {
      vi.advanceTimersToNextTimer();
    });
  expect(result.current.busy).toBe(false);
  rerender({ key: 1, waiting: true });
  expect(result.current).toMatchObject({ bridge: 'typing', notes: 'reading' });
  tick();
  expect(result.current.bridge).toBe('revealing');
  tick();
  tick();
  expect(result.current).toMatchObject({ bridge: 'settled', notes: 'typing' });
  tick();
  act(() => {
    vi.advanceTimersByTime(30000);
  });
  expect(result.current).toMatchObject({ notes: 'typing', question: 'reading' });
  rerender({ key: 1, waiting: false });
  expect(result.current).toMatchObject({ notes: 'revealing', question: 'reading' });
  tick();
  tick();
  expect(result.current).toMatchObject({ notes: 'settled', question: 'typing' });
  tick();
  tick();
  expect(result.current.busy).toBe(false);
});
