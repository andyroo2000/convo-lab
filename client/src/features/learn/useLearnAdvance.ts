import { useRef, useState } from 'react';
import { clearLessonDrafts, clearMatchingDraft } from './useLearnDraft';
import learnStepKey from './learnStepKey';
import type { LearnAction, LearnSession } from './types';
import type useLearnSession from './useLearnSession';

interface Pending {
  text: string;
  version: number;
}

export default function useLearnAdvance(
  session: LearnSession,
  prefix: string,
  send: ReturnType<typeof useLearnSession>['send'],
  busy: boolean
) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [generation, reset] = useState(0);
  const [pending, setPending] = useState<Pending>();
  const storageKey = prefix + learnStepKey(session.state);

  async function advance(action: LearnAction, discard?: string) {
    if (busy) return;
    await send({ action });
    if (discard) clearMatchingDraft(storageKey, discard);
    if (action === 'restart') {
      clearLessonDrafts(prefix);
      reset((n) => n + 1);
    }
  }

  function navigate(action: LearnAction) {
    const text = field.current?.value;
    // Stages have bookmarks, but a previous workbook question cannot be reopened.
    const leavingQuestion = action === 'next' && session.state.phase === 'exercise';
    if (leavingQuestion && text?.trim()) {
      setPending({ text, version: session.version });
      return;
    }
    advance(action).catch(() => undefined);
  }

  function cancel() {
    setPending(undefined);
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }

  function proceed() {
    setPending(undefined);
    if (pending?.version === session.version) advance('next', pending.text).catch(() => undefined);
  }
  const discard = pending?.version === session.version ? { cancel, proceed } : undefined;
  return { field, storageKey, generation, navigate, discard };
}
