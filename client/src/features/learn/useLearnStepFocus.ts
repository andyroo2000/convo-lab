import { useState } from 'react';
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
  bridge: boolean;
};

function savedStep(turn: LearnTurn): LearnStep {
  const parts = turn.stepKey.split(':');
  const [type] = parts;
  const phase = type === 'exercise' || type === 'ready' || type === 'complete' ? type : 'check';
  return {
    key: turn.stepKey,
    state: { phase, index: Number(parts.at(-1)) },
    prompt: turn.prompt ?? null,
    bridge: false,
  };
}

function snapshot(session: LearnSession, mode: Mode): LearnStep {
  const { phase, index } = session.state;
  return {
    key: learnStepKey(session.state),
    state: { phase, index },
    prompt: session.prompt,
    bridge: mode === 'point',
  };
}

function restoredSteps(turns: LearnTurn[], previous?: Map<string, LearnStep>) {
  const steps = new Map(previous);
  turns.forEach((turn) => {
    if (!steps.has(turn.stepKey)) steps.set(turn.stepKey, savedStep(turn));
  });
  return steps;
}

function initial(session: LearnSession) {
  const steps = restoredSteps(session.state.turns);
  const current = snapshot(session, 'static');
  steps.set(current.key, current);
  return {
    steps,
    current,
    mode: 'static' as Mode,
    start: session.version,
    count: session.state.turns.length,
  };
}

function entrance(session: LearnSession, next: boolean, seen: boolean): Mode {
  if (!next || seen) return 'static';
  if (session.state.phase === 'check' && session.prompt?.teaching) return 'point';
  return session.state.phase === 'exercise' ? 'prompt' : 'static';
}

function visit(trail: ReturnType<typeof initial>, session: LearnSession, query: Workflow) {
  const { turns } = session.state;
  const restarted = query.restartVersion === session.version && trail.start !== session.version;
  if (restarted || turns.length < trail.count) return initial(session);

  const key = learnStepKey(session.state);
  const count = turns.length;
  const same = trail.current.key === key;
  if (same && count === trail.count) return trail;
  // A refetch may include exchanges visited elsewhere, even back on this step.
  const steps = restoredSteps(turns.slice(trail.count), trail.steps);
  if (same) return { ...trail, steps, count };
  const mode = entrance(session, query.advancing, steps.has(key));
  const current = snapshot(session, mode);
  steps.set(key, current);
  return { ...trail, steps, current, mode, count };
}

export default function useLearnStepFocus(session: LearnSession, query: Workflow) {
  // The API stores prompts alongside replies only. Keep a compact snapshot for
  // explanations the learner read and advanced past without sending a message.
  const [trail, remember] = useState(() => initial(session));
  const view = visit(trail, session, query);
  // Never commit a preview to history. A failed navigation restores the last visit.
  if (view !== trail && !query.savingProgress) remember(view);
  const intro = usePointIntro(view.current.key, query.sendError ? 'static' : view.mode);
  return { ...view, intro };
}
