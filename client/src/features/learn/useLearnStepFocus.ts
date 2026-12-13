import { useLayoutEffect, useMemo, useState } from 'react';
import usePointIntro from '../journal-practice/usePointIntro';
import learnStepKey from './learnStepKey';
import type { LearnSession, LearnTurn } from './types';
import type useLearnSession from './useLearnSession';

type Workflow = ReturnType<typeof useLearnSession>;
type Mode = Parameters<typeof usePointIntro>[1];

export type LearnStep = {
  key: string;
  state: Pick<LearnSession['state'], 'phase' | 'index'>;
  prompt: LearnSession['prompt'];
  bridgeFrom?: string;
};

function savedStep(turn: LearnTurn): LearnStep {
  const parts = turn.stepKey.split(':');
  const [type] = parts;
  const phase = type === 'exercise' || type === 'ready' || type === 'complete' ? type : 'check';
  return {
    key: turn.stepKey,
    state: { phase, index: Number(parts.at(-1)) },
    prompt: turn.prompt ?? null,
  };
}

function snapshot(session: LearnSession, bridgeFrom?: string): LearnStep {
  const { phase, index } = session.state;
  return {
    key: learnStepKey(session.state),
    state: { phase, index },
    prompt: session.prompt,
    bridgeFrom,
  };
}

// Keep a single copy of each point, in order of the learner's most recent visits.
function latest(steps: Map<string, LearnStep>, step: LearnStep) {
  steps.delete(step.key);
  steps.set(step.key, step);
}

function restoredSteps(turns: LearnTurn[], previous?: Map<string, LearnStep>) {
  const steps = new Map(previous);
  turns.forEach((turn) => {
    latest(steps, steps.get(turn.stepKey) ?? savedStep(turn));
  });
  return steps;
}

function initial(session: LearnSession) {
  const steps = restoredSteps(session.state.turns);
  const current = snapshot(session);
  latest(steps, current);
  return {
    steps,
    current,
    feedbackId: undefined as string | undefined,
    mode: 'static' as Mode,
    start: session.version,
    count: session.state.turns.length,
  };
}

function entrance(session: LearnSession, next: boolean, seen: boolean, feedbackId?: string): Mode {
  if (feedbackId) return 'static';
  if (!next || seen) return 'static';
  if (session.state.phase === 'check' && session.prompt?.teaching) return 'point';
  return session.state.phase === 'exercise' ? 'prompt' : 'static';
}

function arrivingFeedback(trail: ReturnType<typeof initial>, turns: LearnTurn[]) {
  if (trail.current.state.phase !== 'exercise' || turns.length !== trail.count + 1)
    return undefined;
  const turn = turns[trail.count];
  return turn.kind === 'answer' && turn.stepKey === trail.current.key ? turn.id : undefined;
}

function visit(
  trail: ReturnType<typeof initial>,
  session: LearnSession,
  advancing: boolean,
  restartVersion?: number
) {
  const { turns } = session.state;
  const restarted = restartVersion === session.version && trail.start !== session.version;
  if (restarted || turns.length < trail.count) return initial(session);

  const key = learnStepKey(session.state);
  const count = turns.length;
  const same = trail.current.key === key;
  if (same && count === trail.count) return trail;
  // A refetch may include exchanges visited elsewhere, even back on this step.
  const steps = restoredSteps(turns.slice(trail.count), trail.steps);
  if (same) {
    latest(steps, trail.current);
    return { ...trail, steps, count };
  }
  // A single response can contain feedback and the next point. Start reading
  // at the feedback and let the new content follow it without a second intro.
  const feedbackId = arrivingFeedback(trail, turns);
  const mode = entrance(session, advancing, steps.has(key), feedbackId);
  const current = snapshot(session, mode === 'point' ? trail.current.key : undefined);
  latest(steps, current);
  return { ...trail, steps, current, mode, count, feedbackId };
}

export default function useLearnStepFocus(session: LearnSession, query: Workflow) {
  // The API stores prompts alongside replies only. Keep a compact snapshot for
  // explanations the learner read and advanced past without sending a message.
  const [trail, remember] = useState(() => initial(session));
  const { advancing, restartVersion, savingProgress } = query;
  const view = useMemo(
    () => visit(trail, session, advancing, restartVersion),
    [trail, session, advancing, restartVersion]
  );
  // Never commit a preview to history. A failed navigation restores the last visit.
  useLayoutEffect(() => {
    if (view !== trail && !savingProgress) remember(view);
  }, [view, trail, savingProgress]);
  const intro = usePointIntro(view.current.key, query.sendError ? 'static' : view.mode);
  return { ...view, intro };
}
