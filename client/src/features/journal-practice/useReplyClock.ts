import { useLayoutEffect, useRef, useState } from 'react';
import { replyFrame, replyPlan, replyTiming } from './replyTiming';

export type Submission = {
  version: number;
  count: number;
  height: number;
  text: string | null;
};

function startClock(request: Submission) {
  return {
    request,
    start: performance.now(),
    sent: request.text ? replyTiming.pop : 0,
    approved: Infinity,
    ready: Infinity,
  };
}

type Clock = ReturnType<typeof startClock>;
type Frame = ReturnType<typeof replyFrame> & { request: Submission };

function observe(clock: Clock, render: (frame: Frame) => void) {
  const deadlines = Object.values(replyPlan(clock)).filter(Number.isFinite);
  let timer: number;
  function tick() {
    const elapsed = performance.now() - clock.start;
    render({ request: clock.request, ...replyFrame(clock, elapsed) });
    const next = Math.min(...deadlines.filter((time) => time > elapsed));
    if (Number.isFinite(next)) timer = window.setTimeout(tick, Math.ceil(next - elapsed));
  }
  tick();
  return () => window.clearTimeout(timer);
}

const initial = { started: false, paused: false, reacted: false, reveal: false };

function motionFor(request?: Submission, frame?: Frame) {
  const current = frame?.request === request ? frame : undefined;
  const outgoing =
    request?.text && (current?.sending ?? true)
      ? { count: request.count, text: request.text }
      : undefined;
  const { started, paused, reacted, reveal } = current ?? initial;
  return { outgoing, started, paused, reacted, reveal };
}

function recordArrival(clock: Clock, ready: boolean, approved: boolean) {
  const elapsed = performance.now() - clock.start;
  return {
    ...clock,
    approved: approved ? Math.min(elapsed, clock.approved) : clock.approved,
    ready: ready ? Math.min(elapsed, clock.ready) : clock.ready,
  };
}

// Preserve the first receipt and content timestamps across polling and SSE.
// Each new send has its own clock. The effect also cancels timers on recovery.
export default function useReplyClock(
  request: Submission | undefined,
  ready: boolean,
  approved = false
) {
  const active = useRef<Clock>();
  const [frame, render] = useState<Frame>();
  useLayoutEffect(() => {
    if (!request) {
      active.current = undefined;
      return undefined;
    }
    const clock = active.current?.request === request ? active.current : startClock(request);
    active.current = recordArrival(clock, ready, approved);
    return observe(active.current, render);
  }, [request, ready, approved]);

  return motionFor(request, frame);
}
