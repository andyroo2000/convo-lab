// Preset 08 at 0.75×. Deadlines below are relative to the local send.
// The request runs immediately and time spent waiting counts toward typing.
export const replyTiming = {
  pop: 400,
  reaction: 480,
  reading: 1467,
  reactionLead: 1133,
  pending: 800,
  typing: 2200,
  pause: 1267,
} as const;

type Arrival = {
  sent: number;
  approved: number;
  ready: number;
};

export function replyPlan({ sent, approved, ready }: Arrival) {
  const pending = sent ? sent + replyTiming.pending : 0;
  const badge = Math.max(sent + replyTiming.reading, approved);
  // Never roll back to "reading" when approval arrives after the dots.
  const typing = approved <= pending ? badge + replyTiming.reactionLead : pending;
  const firstPass = typing + replyTiming.typing;
  const restart = firstPass + replyTiming.pause;
  const afterBadge = Number.isFinite(badge) ? badge + replyTiming.reactionLead : 0;
  const reveal = Math.max(firstPass, ready, afterBadge);
  return { sent, badge, typing, firstPass, restart, reveal };
}

export function replyFrame(arrival: Arrival, elapsed: number) {
  const plan = replyPlan(arrival);
  const paused =
    arrival.ready > plan.firstPass &&
    elapsed >= plan.firstPass &&
    Math.min(elapsed, arrival.ready) < plan.restart;
  return {
    sending: elapsed < plan.sent,
    reacted: elapsed >= plan.badge,
    started: elapsed >= plan.typing,
    paused: paused && elapsed < plan.reveal,
    reveal: elapsed >= plan.reveal,
  };
}
