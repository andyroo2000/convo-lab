import { useLayoutEffect, useRef } from 'react';
import { useLessonIntro } from '../journal-practice/usePracticePresentation';
import learnStepKey from './learnStepKey';
import type { LearnSession } from './types';

export default function useLearnStepFocus(session: LearnSession) {
  const key = learnStepKey(session.state);
  const previous = useRef(key);
  const checking = session.state.phase === 'check';
  const intro = useLessonIntro(checking ? key : null);
  useLayoutEffect(() => {
    if (previous.current !== key && !checking) {
      document
        .getElementById('learn-current-step')
        ?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    }
    previous.current = key;
  }, [key, checking]);
  return intro;
}
