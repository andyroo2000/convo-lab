import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';
import type { Conversation } from './practiceHistory';
import usePointIntro from './usePointIntro';

export type LessonIntro = 'reading' | 'typing' | 'paused' | 'revealing' | 'settled';

type Workflow = Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'interrupted' | 'error'>;

function hasQuestion({ phase, turns }: PracticeSession['state']) {
  return phase === 'exercise' && turns.length > 0;
}

function usePracticeIntro(session: Conversation, pending: boolean, inactive: boolean) {
  const { topicIndex, turns, lesson } = session.state;
  const waiting = pending && !lesson && !turns.length;
  const mode = session.history?.length ? 'point' : 'initial';
  return usePointIntro(
    inactive ? null : topicIndex,
    inactive ? 'static' : mode,
    !inactive && waiting
  );
}

function canInteract(session: Conversation, replying: boolean, introducing: boolean) {
  return !replying && !introducing && !session.busy && !session.pendingText;
}

function loadingState(session: Conversation, workflow: Workflow) {
  const recovery = workflow.interrupted || Boolean(workflow.error);
  const preparing = workflow.busy && !recovery && session.state.phase === 'topics';
  const status = session.busy && !preparing && !recovery;
  return { recovery, preparing, status };
}

export default function usePracticePresentation(
  session: Conversation,
  workflow: Workflow,
  replying: boolean
) {
  const { recovery, preparing, status } = loadingState(session, workflow);
  const resetScroll = ['topics', 'complete'].includes(session.state.phase);
  const intro = usePracticeIntro(session, session.busy || recovery, resetScroll);
  const available = canInteract(session, replying, intro.busy);
  return {
    intro,
    preparing,
    resetScroll,
    status,
    choices: available && !recovery,
    // A failed or interrupted submission must keep the learner's draft visible.
    composer: available && hasQuestion(session.state),
    available,
  };
}
