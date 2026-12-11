import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useReducedMotion } from 'framer-motion';
import useReplyMotion from '../useReplyMotion';
import type { PracticeAction, PracticeSession, PracticeTurn } from '../types';

vi.mock('framer-motion', () => ({ useReducedMotion: vi.fn() }));

const question: PracticeTurn = {
  id: 'q1',
  role: 'tutor',
  kind: 'question',
  text: 'Say you went to the library.',
  blocks: [],
  segments: [],
};
const answer: PracticeTurn = {
  ...question,
  role: 'learner',
  kind: 'answer',
  id: 'a1',
  text: '図書館に行きました。',
};
const receipt = { ...question, id: 'a1-tutor', kind: 'correct', text: 'いいですね！' };
const note = { ...receipt, reinforcement: 'に marks the destination.' };
const followUp = { ...question, id: 'q2', text: 'What did you read?' };
const feedback = { ...question, kind: 'feedback', id: 'feedback', text: 'Try the past tense.' };

function session(version: number, additions: PracticeTurn[] = [], busy = false): PracticeSession {
  return {
    id: 'practice',
    entryId: 'entry',
    analysisId: 'analysis',
    version,
    replyRevision: 0,
    busy,
    pendingText: null,
    error: null,
    state: {
      phase: 'exercise',
      topics: [],
      topicsReady: true,
      topicIds: [],
      topicIndex: 0,
      lesson: null,
      turns: [question, ...additions],
    },
  };
}

function lesson(initialProps = session(1)) {
  const send = vi.fn().mockResolvedValue(null);
  const view = renderHook(
    (value) => useReplyMotion(value, { send, busy: value.busy, error: value.error }),
    { initialProps }
  );
  function submit(action: PracticeAction = 'answer') {
    act(() => {
      view.result.current.send(action, { text: answer.text }).catch(() => undefined);
    });
  }
  return { ...view, submit, send };
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(useReducedMotion).mockReturnValue(false);
});
afterEach(() => {
  vi.useRealTimers();
});

it('pops the reaction before the reveal, then retires motion without replay on reload', () => {
  const { submit, rerender, result } = lesson();
  const response = session(2, [answer, note, followUp]);
  submit();
  rerender(response);
  expect(result.current.motion).toMatchObject({ receiptId: receipt.id, reveal: false });
  advance(718);
  expect(result.current.motion?.reveal).toBe(false);
  advance(2);
  expect(result.current.motion?.reveal).toBe(true);
  advance(350);
  expect(result.current.motion).toBeUndefined();
  expect(lesson(response).result.current.motion).toBeUndefined();
});

it('does not replay the dots or emoji on an SSE follow-up after a standalone note', () => {
  const { submit, rerender, result } = lesson();
  submit();
  rerender(session(2, [answer, note], true));
  advance(1300);
  expect(result.current.motion).toMatchObject({ waiting: true, reveal: true });
  rerender(session(3, [answer, note, followUp]));
  expect(result.current.motion).toMatchObject({
    waiting: false,
    reveal: true,
    latestId: followUp.id,
  });
  advance(350);
  expect(result.current.motion).toBeUndefined();
});

it('gives delayed approvals a brief lead even after the original typing timer elapsed', () => {
  const { submit, rerender, result, send } = lesson();
  submit();
  rerender({ ...session(2, [], true), pendingText: answer.text });
  advance(1300);
  submit();
  expect(send).toHaveBeenCalledTimes(1);
  expect(result.current.motion).toMatchObject({ pendingText: answer.text, reveal: false });
  rerender(session(3, [answer, receipt, followUp]));
  expect(result.current.motion).toMatchObject({ receiptId: receipt.id, reveal: false });
  advance(209);
  expect(result.current.motion?.reveal).toBe(false);
  advance(1);
  expect(result.current.motion?.reveal).toBe(true);
});

it.each(['ready', 'another', 'message', 'answer'] as const)(
  'skips the reaction lead for ordinary %s replies',
  (action) => {
    const { submit, rerender, result } = lesson();
    submit(action);
    rerender(
      session(2, action === 'ready' || action === 'another' ? [followUp] : [answer, feedback])
    );
    advance(509);
    expect(result.current.motion).toMatchObject({ receiptId: undefined, reveal: false });
    advance(1);
    expect(result.current.motion?.reveal).toBe(true);
  }
);

it('credits time spent waiting for a slow initial request', () => {
  const { submit, rerender, result } = lesson();
  submit('message');
  advance(300);
  advance(600);
  expect(result.current.motion?.pendingText).toBe(answer.text);
  rerender(session(2, [answer, feedback]));
  expect(result.current.motion?.reveal).toBe(true);
});

it('skips motion on reduced motion, retries after errors, and finished lessons', () => {
  vi.mocked(useReducedMotion).mockReturnValue(true);
  const reduced = lesson();
  reduced.submit();
  reduced.rerender(session(2, [answer, note, followUp]));
  expect(reduced.result.current.motion).toBeUndefined();
  vi.mocked(useReducedMotion).mockReturnValue(false);
  const { submit, rerender, result } = lesson();
  submit();
  rerender({ ...session(2), error: 'Please retry.' });
  rerender(session(3, [answer, note]));
  expect(result.current.motion).toBeUndefined();
  submit('finish');
  rerender(session(4, [answer, note]));
  expect(result.current.motion).toBeUndefined();
});
