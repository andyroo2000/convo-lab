import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import useReplyClock, { type Submission } from '../journal-practice/useReplyClock';
import { showStaticReply, stopOnInput, useLiveScroll } from '../journal-practice/useReplyScroll';
import { replyTiming } from '../journal-practice/replyTiming';
import usePointIntro from '../journal-practice/usePointIntro';
import learnStepKey from './learnStepKey';
import { practiceReply, presentFeedback } from './learnFeedback';
import type { LearnAction, LearnSession } from './types';

type Send = (action: LearnAction, text?: string) => Promise<LearnSession>;
type LearnSubmission = Submission & { source: LearnSession };

// Only hold back navigation for the answer just graded, never a refetch or a check-in.
function accepted(request: LearnSubmission, session: LearnSession) {
  if (session.state.turns.length !== request.count + 1) return undefined;
  const turn = session.state.turns[request.count];
  if (!turn.correct || turn.kind !== 'answer') return undefined;
  return turn.stepKey === learnStepKey(request.source.state) ? turn.id : undefined;
}

function leftStep(pending: LearnSubmission, session: LearnSession) {
  return learnStepKey(session.state) !== learnStepKey(pending.source.state);
}

function activeSubmission(pending: LearnSubmission | undefined, session: LearnSession) {
  if (!pending) return { display: session };
  const receiptId = accepted(pending, session);
  if (receiptId) return { request: pending, receiptId, display: pending.source };
  if (leftStep(pending, session)) return { display: session };
  return { request: pending, display: session };
}

function captureSubmission(
  session: LearnSession,
  text: string,
  end: HTMLDivElement | null
): LearnSubmission {
  return {
    text,
    source: session,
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
  return { reveal: clock.reveal, pending: waiting || (!clock.started && !clock.reacted) };
}

type Delivery = {
  clock: ReturnType<typeof useReplyClock>;
  waiting: boolean;
  reduced: boolean;
  receiptId?: string;
  latestId?: string;
};

function delivery(
  request: LearnSubmission | undefined,
  { clock, waiting, reduced, receiptId, latestId }: Delivery
) {
  if (!request) return undefined;
  const { reveal, pending } = deliveryFrame(clock, waiting, reduced);
  return {
    ...clock,
    receiptId,
    waiting,
    reveal,
    pendingText: pending ? request.text : null,
    latestId,
    count: request.count,
  };
}

function useDelivery(
  { request, receiptId, end }: ReturnType<typeof useSubmission>,
  session: LearnSession,
  reduced: boolean
) {
  const { turns } = session.state;
  const waiting = Boolean(request && turns.length <= request.count);
  const animated = reduced ? undefined : request;
  const clock = useReplyClock(animated, !waiting, Boolean(receiptId));
  const motion = delivery(request, {
    clock,
    waiting,
    reduced,
    receiptId,
    latestId: turns.at(-1)?.id,
  });
  useLiveScroll({ end, request: animated, motion });
  return motion;
}

function useSubmission(session: LearnSession, send: Send) {
  const end = useRef<HTMLDivElement>(null);
  const [pending, setRequest] = useState<LearnSubmission>();
  const active = activeSubmission(pending, session);
  const submit: Send = async (action, text) => {
    if (!text) return send(action, text);
    const current = captureSubmission(session, text, end.current);
    setRequest(current);
    try {
      const choice = session.state.practiceOffer ? practiceReply(text) : action;
      const result = await send(choice, text);
      if (result.state.turns.length <= current.count || !activeSubmission(current, result).request)
        setRequest(undefined);
      return result;
    } catch (error) {
      setRequest(undefined);
      throw error;
    }
  };
  return { ...active, end, submit, setRequest };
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

function useFeedback(session: LearnSession, motion: ReturnType<typeof useDelivery>) {
  const turns = presentFeedback(visibleTurns(session, motion), motion);
  const last = turns.at(-1);
  const followUpId = session.state.practiceOffer === 'more' && last?.invitation ? last.id : null;
  const followUp = usePointIntro(followUpId, followUpId ? 'prompt' : 'static');
  return { turns, followUp };
}

function alignOffer(end: HTMLDivElement | null) {
  // WebKit may restore the old scroll position after React mounts. Japanese font
  // loading can also reflow the transcript. Yield immediately to the learner.
  const root = end?.parentElement;
  if (!root) return undefined;
  const align = () => showStaticReply(end);
  const observer = new ResizeObserver(align);
  const stop = () => {
    observer.disconnect();
    window.removeEventListener('load', align);
  };
  const cleanup = stopOnInput(stop);
  align();
  observer.observe(root);
  window.addEventListener('load', align, { once: true });
  return () => {
    stop();
    cleanup();
  };
}

function useRestoredOffer(
  { busy, state, version }: LearnSession,
  { end, request }: ReturnType<typeof useSubmission>
) {
  const firstReady = useRef<number>();
  useEffect(() => {
    // A lesson reopened mid-answer may publish the invitation on the first poll.
    if (busy || request) return undefined;
    firstReady.current ??= version;
    if (firstReady.current !== version || !state.practiceOffer) return undefined;
    return alignOffer(end.current);
  }, [busy, state.practiceOffer, end, version, request]);
}

export default function useLearnReply(session: LearnSession, send: Send) {
  const submission = useSubmission(session, send);
  const { end, submit, display } = submission;
  useRestoredOffer(session, submission);
  const reduced = Boolean(useReducedMotion());
  const motion = useDelivery(submission, session, reduced);
  useSettle(submission, reduced, motion?.reveal);
  const feedback = useFeedback(session, reduced ? undefined : motion);
  return {
    end,
    submit,
    motion,
    display,
    typing: Boolean(motion?.started),
    ...feedback,
  };
}
