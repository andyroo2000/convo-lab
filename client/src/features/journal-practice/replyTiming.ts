// Milliseconds. The row, bubble and viewport move together during expansion.
// A pending tutor response uses the typing interval while the learner waits.
export const replyTiming = {
  outgoing: 320,
  reaction: 360,
  reactionLead: 420,
  entrance: 300,
  typing: 1080,
  expansion: 520,
} as const;

export function revealDelay(reaction: boolean, elapsed: number) {
  // A late grade still gets a brief lead without repeating the full typing delay.
  const lead = reaction ? replyTiming.reactionLead : 0;
  return lead + Math.max(0, replyTiming.typing - elapsed);
}
