import { useEffect } from 'react';
import type { ClozePilotAction } from '../lib/clozePilotApi';
import { getKeyboardGrade, isReviewInputBlocked, isReviewSpace } from '../lib/studyReviewKeys';

interface ShortcutOptions {
  enabled: boolean;
  revealed: boolean;
  act: (action: ClozePilotAction) => Promise<void>;
  replayAnswer: () => void;
}

export default function useClozePilotShortcuts({
  enabled,
  revealed,
  act,
  replayAnswer,
}: ShortcutOptions) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (isReviewInputBlocked(event)) return;
      if (isReviewSpace(event)) {
        event.preventDefault();
        if (revealed) replayAnswer();
        else act('reveal');
        return;
      }
      if (!revealed) return;
      const grade = getKeyboardGrade(event);
      if (!grade) return;
      event.preventDefault();
      act(grade);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [act, enabled, replayAnswer, revealed]);
}
