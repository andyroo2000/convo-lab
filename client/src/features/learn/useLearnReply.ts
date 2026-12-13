import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import useReplyClock, { type Submission } from '../journal-practice/useReplyClock';
import { showStaticReply, useLiveScroll } from '../journal-practice/useReplyScroll';
import { replyTiming } from '../journal-practice/replyTiming';
import learnStepKey from './learnStepKey';
import type { LearnAction, LearnSession } from './types';

type Send = (action: LearnAction, text?: string) => Promise<LearnSession>;
type LearnSubmission = Submission & { stepKey: string };

function responsePending(count: number, request?: Submission) {
  return Boolean(request && count <= request.count);
}

// A replay may have no new turn. A check-in that advances uses the next step's intro.
function hasReplyOnStep(before: LearnSession, after: LearnSession) {
  if (learnStepKey(after.state) !== learnStepKey(before.state)) return false;
  return after.state.turns.length > before.state.turns.length;
}

function captureSubmission(
  session: LearnSession,
  text: string,
  end: HTMLDivElement | null
): LearnSubmission {
  return {
    text,
    stepKey: learnStepKey(session.state),
    count: session.state.turns.length,
    version: session.version,
    height: end?.parentElement?.offsetHeight ?? 0,
  };
}

function deliveryFrame(
  clock: ReturnType<typeof useReplyClock>,
  waiting: boolean,
  reduced: boolean
) {
  if (reduced) return { reveal: !waiting, pending: waiting };
  return { reveal: clock.reveal, pending: waiting || !clock.started };
}

function useDelivery(request: Submission | undefined, session: LearnSession, reduced: boolean) {
  const { turns } = session.state;
  const waiting = responsePending(turns.length, request);
  const clock = useReplyClock(reduced ? undefined : request, !waiting);
  if (!request) return undefined;
  const { reveal, pending } = deliveryFrame(clock, waiting, reduced);
  return {
    ...clock,
    waiting,
    reveal,
    pendingText: pending ? request.text : null,
    latestId: turns.at(-1)?.id,
    count: request.count,
  };
}

function useSubmission(session: LearnSession, send: Send) {
  const end = useRef<HTMLDivElement>(null);
  const [pending, setRequest] = useState<LearnSubmission>();
  // The cache can publish the next step before send resolves. Its intro now owns the scroll.
  const request = pending?.stepKey === learnStepKey(session.state) ? pending : undefined;
  const submit: Send = async (action, text) => {
    if (!text) return send(action, text);
    setRequest(captureSubmission(session, text, end.current));
    try {
      const result = await send(action, text);
      if (!hasReplyOnStep(session, result)) setRequest(undefined);
      return result;
    } catch (error) {
      setRequest(undefined);
      throw error;
    }
  };
  return { request, end, submit, setRequest };
}

function useSettle(
  { request, end, setRequest }: ReturnType<typeof useSubmission>,
  reduced: boolean,
  revealed?: boolean
) {
  useEffect(() => {
    if (!revealed) return undefined;
    if (reduced) showStaticReply(end.current);
    const timer = window.setTimeout(
      () => setRequest(undefined),
      reduced ? 0 : replyTiming.pop + 50
    );
    return () => window.clearTimeout(timer);
  }, [request, revealed, reduced, end, setRequest]);
}

function visibleTurns(session: LearnSession, motion: ReturnType<typeof useDelivery>) {
  const { turns } = session.state;
  return motion?.pendingText ? turns.slice(0, motion.count) : turns;
}

export default function useLearnReply(session: LearnSession, send: Send) {
  const submission = useSubmission(session, send);
  const { request, end, submit } = submission;
  const reduced = Boolean(useReducedMotion());
  const motion = useDelivery(request, session, reduced);
  useLiveScroll({ end, request: reduced ? undefined : request, motion });
  useSettle(submission, reduced, motion?.reveal);
  return {
    end,
    submit,
    motion,
    typing: Boolean(motion?.started),
    turns: visibleTurns(session, motion),
  };
}
