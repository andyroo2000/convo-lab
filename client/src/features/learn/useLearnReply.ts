import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import useReplyClock, { type Submission } from '../journal-practice/useReplyClock';
import { showStaticReply, useLiveScroll } from '../journal-practice/useReplyScroll';
import { replyTiming } from '../journal-practice/replyTiming';
import learnStepKey from './learnStepKey';
import type { LearnAction, LearnSession } from './types';

type Send = (action: LearnAction, text?: string) => Promise<LearnSession>;

function responsePending(count: number, request?: Submission) {
  return Boolean(request && count <= request.count);
}

function useDelivery(request: Submission | undefined, session: LearnSession, reduced: boolean) {
  const { turns } = session.state;
  const waiting = responsePending(turns.length, request);
  const clock = useReplyClock(reduced ? undefined : request, !waiting);
  if (!request) return undefined;
  const reveal = reduced ? !waiting : clock.reveal;
  const pendingText = waiting || (!clock.started && !reduced) ? request.text : null;
  return { ...clock, waiting, reveal, pendingText, latestId: turns.at(-1)?.id };
}

function useSubmission(session: LearnSession, send: Send) {
  const end = useRef<HTMLDivElement>(null);
  const [request, setRequest] = useState<Submission>();
  const submit: Send = async (action, text) => {
    if (!text) return send(action, text);
    const count = session.state.turns.length;
    setRequest({
      text,
      count,
      version: session.version,
      height: end.current?.parentElement?.offsetHeight ?? 0,
    });
    try {
      const result = await send(action, text);
      // A check-in can advance in the same response. Leave the new step's scroll
      // and typing sequence to the lesson instead of replaying the old reply.
      if (
        result.state.turns.length <= count ||
        learnStepKey(result.state) !== learnStepKey(session.state)
      ) {
        setRequest(undefined);
      }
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
    if (reduced && revealed) showStaticReply(end.current);
    if (!revealed) return undefined;
    const timer = window.setTimeout(
      () => setRequest(undefined),
      reduced ? 0 : replyTiming.pop + 50
    );
    return () => window.clearTimeout(timer);
  }, [request, revealed, reduced, end, setRequest]);
}

export default function useLearnReply(session: LearnSession, send: Send) {
  const submission = useSubmission(session, send);
  const { request, end, submit } = submission;
  const reduced = Boolean(useReducedMotion());
  const motion = useDelivery(request, session, reduced);
  useLiveScroll({ end, request: reduced ? undefined : request, motion });
  useSettle(submission, reduced, motion?.reveal);
  const { turns } = session.state;
  return {
    end,
    submit,
    motion,
    typing: Boolean(motion?.started && !reduced),
    turns: motion?.pendingText && request ? turns.slice(0, request.count) : turns,
  };
}
