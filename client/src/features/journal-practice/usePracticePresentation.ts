import { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { replyTiming } from './replyTiming';
import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';

export type LessonIntro = 'reading' | 'typing' | 'revealing' | 'settled';

const readingLead = 450;
const revealAt = readingLead + replyTiming.typing;

function showLesson() {
  const paper = document.querySelector('.practice-teaching');
  const question = paper?.nextElementSibling;
  // Fit the check-in as well when possible, without skipping the top of the explanation.
  if (question && question.getBoundingClientRect().bottom + window.scrollY > window.innerHeight) {
    paper?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    return;
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export function useLessonIntro(topic: number | string | null) {
  // A saved explanation is history. Only animate the transition into a new lesson.
  const previous = useRef(topic);
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<LessonIntro>('settled');

  useLayoutEffect(() => {
    const entering = topic !== null && previous.current !== topic;
    previous.current = topic;
    if (entering) showLesson();
    if (!entering || reduced) {
      setStage('settled');
      return undefined;
    }
    setStage('reading');
    const typing = window.setTimeout(() => setStage('typing'), readingLead);
    const reveal = window.setTimeout(() => setStage('revealing'), revealAt);
    const finish = window.setTimeout(() => setStage('settled'), revealAt + replyTiming.expansion);
    return () => {
      window.clearTimeout(typing);
      window.clearTimeout(reveal);
      window.clearTimeout(finish);
    };
  }, [topic, reduced]);

  return stage;
}

type Workflow = Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'interrupted' | 'error'>;

function preparingLesson(session: PracticeSession, busy: boolean) {
  if (!busy) return false;
  const { phase, lesson, turns } = session.state;
  if (phase === 'topics') return true;
  // The next point keeps the previous phase until its new lesson arrives.
  return session.busy && !lesson && !turns.length;
}

function canReply(session: PracticeSession, animating: boolean) {
  return !animating && !session.busy && !session.pendingText;
}

function hasQuestion({ phase, turns }: PracticeSession['state']) {
  return phase === 'exercise' && turns.length > 0;
}

function explanationIndex({ phase, lesson, topicIndex }: PracticeSession['state']) {
  return phase === 'explanation' && lesson ? topicIndex : null;
}
export default function usePracticePresentation(
  session: PracticeSession,
  workflow: Workflow,
  replying: boolean
) {
  const intro = useLessonIntro(explanationIndex(session.state));
  const recovery = workflow.interrupted || Boolean(workflow.error);
  const preparing = preparingLesson(session, workflow.busy && !recovery);
  const available = canReply(session, replying || intro !== 'settled');
  return {
    intro,
    preparing,
    status: session.busy && !preparing && !recovery,
    choices: available && !recovery,
    // A failed or interrupted submission must keep the learner's draft visible.
    composer: available && hasQuestion(session.state),
    available,
  };
}
