import { act, renderHook, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useReducedMotion } from 'framer-motion';
import useReplyMotion from '../useReplyMotion';
import useReplyScroll from '../useReplyScroll';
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
      view.result.current
        .send(
          action,
          action === 'answer' || action === 'message' ? { text: answer.text } : undefined
        )
        .catch(() => undefined);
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('pops the reaction before the reveal, then retires motion without replay on reload', () => {
  const { submit, rerender, result } = lesson();
  const response = session(2, [answer, note, followUp]);
  submit();
  rerender(response);
  expect(result.current.motion).toMatchObject({ receiptId: receipt.id, reveal: false });
  expect(result.current.motion?.outgoing).toEqual({ count: 1, text: answer.text });
  advance(399);
  expect(result.current.motion?.outgoing).toBeDefined();
  advance(1);
  expect(result.current.motion?.outgoing).toBeUndefined();
  advance(1466);
  expect(result.current.motion).toMatchObject({ reacted: false, started: false });
  advance(1);
  expect(result.current.motion).toMatchObject({ reacted: true, started: false });
  advance(1132);
  expect(result.current.motion?.started).toBe(false);
  advance(1);
  expect(result.current.motion).toMatchObject({ started: true, paused: false });
  advance(2199);
  expect(result.current.motion?.reveal).toBe(false);
  advance(1);
  expect(result.current.motion?.reveal).toBe(true);
  advance(450);
  expect(result.current.motion).toBeUndefined();
  expect(lesson(response).result.current.motion).toBeUndefined();
});

it('does not replay the dots or emoji on an SSE follow-up after a standalone note', () => {
  const { submit, rerender, result } = lesson();
  submit();
  rerender(session(2, [answer, note], true));
  advance(5200);
  expect(result.current.motion).toMatchObject({ waiting: true, reveal: true });
  rerender(session(3, [answer, note, followUp]));
  expect(result.current.motion).toMatchObject({
    waiting: false,
    reveal: true,
    latestId: followUp.id,
  });
  advance(450);
  expect(result.current.motion).toBeUndefined();
});

it('gives delayed approvals a brief lead even after the original typing timer elapsed', () => {
  const { submit, rerender, result, send } = lesson();
  submit();
  rerender({ ...session(2, [], true), pendingText: answer.text });
  advance(5200);
  submit();
  expect(send).toHaveBeenCalledTimes(1);
  expect(result.current.motion).toMatchObject({ pendingText: answer.text, reveal: false });
  rerender(session(3, [answer, receipt, followUp]));
  expect(result.current.motion).toMatchObject({ receiptId: receipt.id, reveal: false });
  advance(1132);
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
    if (action === 'message' || action === 'answer') advance(1200);
    advance(2199);
    expect(result.current.motion).toMatchObject({ receiptId: undefined, reveal: false });
    advance(1);
    expect(result.current.motion?.reveal).toBe(true);
  }
);

it('pauses and restarts once only while a response is outstanding', () => {
  const { submit, rerender, result } = lesson();
  submit();
  advance(1199);
  expect(result.current.motion?.started).toBe(false);
  advance(1);
  expect(result.current.motion).toMatchObject({ started: true, paused: false });
  advance(2200);
  expect(result.current.motion?.paused).toBe(true);
  advance(1266);
  expect(result.current.motion?.paused).toBe(true);
  advance(1);
  expect(result.current.motion?.paused).toBe(false);
  advance(10000);
  expect(result.current.motion).toMatchObject({ paused: false, reveal: false });
  rerender(session(2, [answer, feedback]));
  expect(result.current.motion).toMatchObject({ paused: false, reveal: true });
});

it('keeps typing for a follow-up if the approval has no explanation yet', () => {
  const { submit, rerender, result } = lesson();
  submit();
  rerender(session(2, [answer, receipt], true));
  advance(5200);
  expect(result.current.motion).toMatchObject({ reacted: true, paused: true, reveal: false });
  rerender(session(3, [answer, receipt, followUp]));
  expect(result.current.motion).toMatchObject({ paused: false, reveal: true });
});

it('lets Enter initiate the glide and stops on a subsequent manual scroll', () => {
  const scroll = vi.fn();
  vi.stubGlobal('scrollTo', scroll);
  const send = vi.fn().mockResolvedValue(null);
  const Exchange = () => {
    const reply = useReplyMotion(session(1), { busy: false, error: null, send });
    useReplyScroll([], reply);
    return (
      <div>
        <div role="log" className="practice-transcript" />
        <input
          aria-label="Reply"
          onKeyDown={() => {
            reply.send('answer', { text: answer.text }).catch(() => undefined);
          }}
        />
        <div ref={reply.end} />
      </div>
    );
  };
  render(<Exchange />);
  const log = screen.getByRole('log');
  vi.spyOn(log, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 320, window.innerHeight + 200)
  );
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
  advance(150);
  expect(scroll).toHaveBeenCalled();
  scroll.mockClear();
  fireEvent.wheel(log);
  advance(200);
  expect(scroll).not.toHaveBeenCalled();
});

it('credits time spent waiting for a slow initial request', () => {
  const { submit, rerender, result } = lesson();
  submit('message');
  advance(3400);
  expect(result.current.motion?.paused).toBe(true);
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
