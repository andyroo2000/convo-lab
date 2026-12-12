import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import { replyTiming, revealDelay } from './replyTiming';
import type { PracticeSession } from './types';
import type usePracticeSession from './usePracticeSession';

type Workflow = Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'error' | 'send'>;
export type Submission = {
  version: number;
  count: number;
  height: number;
  text: string | null;
};

export interface ReplyMotion {
  outgoing?: { count: number; text: string };
  receiptId?: string;
  latestId?: string;
  pendingText: string | null;
  reveal: boolean;
  waiting: boolean;
}

function useOutgoing(request?: Submission) {
  const [arrived, setArrived] = useState<Submission>();
  useLayoutEffect(() => {
    if (!request?.text) {
      setArrived(undefined);
      return undefined;
    }
    const timer = window.setTimeout(() => setArrived(request), replyTiming.outgoing);
    return () => window.clearTimeout(timer);
  }, [request]);
  if (!request?.text || arrived === request) return undefined;
  return { count: request.count, text: request.text };
}

function hasResponse(session: PracticeSession, submission: Submission) {
  if (session.busy) return true;
  return session.state.turns.length > submission.count;
}

function liveSubmission(session: PracticeSession, submission?: Submission) {
  if (!submission) return undefined;
  if (session.state.phase === 'complete') return undefined;
  const updated = session.version > submission.version;
  const active = updated ? hasResponse(session, submission) : Boolean(submission.text);
  return active ? submission : undefined;
}

function captureSubmission(
  session: PracticeSession,
  root: HTMLElement | null | undefined,
  text: string | null = null
) {
  return {
    version: session.version,
    count: session.state.turns.length,
    text,
    height: root?.offsetHeight ?? 0,
  };
}

function useSubmission(
  session: PracticeSession,
  workflow: Workflow,
  end: RefObject<HTMLDivElement>
) {
  const [submission, setSubmission] = useState<Submission>();
  const reduced = useReducedMotion();
  const disallowed = Boolean(reduced || workflow.error);
  useEffect(() => {
    if (disallowed) setSubmission(undefined);
  }, [disallowed]);

  const send: Workflow['send'] = (action, extra) => {
    if (workflow.busy) return Promise.resolve(null);
    const animate = ['answer', 'message', 'ready', 'another'].includes(action);
    setSubmission(
      animate ? captureSubmission(session, end.current?.parentElement, extra?.text) : undefined
    );
    return workflow.send(action, extra);
  };
  const request = liveSubmission(session, submission);
  return { send, request: disallowed ? undefined : request, setSubmission };
}

function useReveal(request: Submission | undefined, reaction: boolean) {
  const phase = useMemo(() => ({ request, reaction }), [request, reaction]);
  const [elapsed, setElapsed] = useState<typeof phase>();
  const start = useRef(0);
  useLayoutEffect(() => {
    start.current = performance.now();
  }, [request]);
  useLayoutEffect(() => {
    if (!request) {
      setElapsed(undefined);
      return undefined;
    }
    // Count the real asynchronous wait toward the dots, including an SSE follow-up.
    const timer = window.setTimeout(
      () => setElapsed(phase),
      revealDelay(reaction, performance.now() - start.current)
    );
    return () => window.clearTimeout(timer);
  }, [request, reaction, phase]);
  return elapsed === phase;
}

function pendingReply(session: PracticeSession, request: Submission) {
  if (session.version <= request.version) return { waiting: true, pendingText: request.text };
  return { waiting: session.busy, pendingText: session.pendingText };
}

function newTurns(session: PracticeSession, request?: Submission) {
  return session.state.turns.slice(request?.count ?? session.state.turns.length);
}

export function useReplyClock(request: Submission | undefined, reaction: boolean) {
  const outgoing = useOutgoing(request);
  const elapsed = useReveal(outgoing ? undefined : request, reaction);
  return { outgoing, elapsed };
}

function useLiveReply(session: PracticeSession, request?: Submission): ReplyMotion | undefined {
  const additions = newTurns(session, request);
  const receipt = additions.find((turn) => turn.kind === 'correct');
  const { outgoing, elapsed } = useReplyClock(request, Boolean(receipt));
  if (!request) return undefined;
  const { waiting, pendingText } = pendingReply(session, request);
  const ready = !waiting || Boolean(receipt?.reinforcement);
  return {
    outgoing,
    receiptId: receipt?.id,
    latestId: additions[additions.length - 1]?.id,
    pendingText,
    waiting,
    reveal: elapsed && ready,
  };
}

export default function useReplyMotion(session: PracticeSession, workflow: Workflow) {
  const end = useRef<HTMLDivElement>(null);
  const { request, send, setSubmission } = useSubmission(session, workflow, end);
  const motion = useLiveReply(session, request);
  const finished = motion?.reveal && !motion.waiting;
  useEffect(() => {
    if (!finished) return undefined;
    const timer = window.setTimeout(() => setSubmission(undefined), replyTiming.expansion + 50);
    return () => window.clearTimeout(timer);
  }, [finished, setSubmission]);
  return { send, motion, end, request };
}
