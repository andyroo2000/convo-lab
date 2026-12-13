import { useRef, useState } from 'react';
import { clearLessonDrafts, clearMatchingDraft } from './useLearnDraft';
import learnStepKey from './learnStepKey';
import type { LearnAction, LearnSession } from './types';
import type useLearnSession from './useLearnSession';

interface Pending {
  text: string;
  action: LearnAction;
  version: number;
}

function leavesReply(action: LearnAction, state: LearnSession['state']) {
  if (action === 'next') return state.phase === 'exercise' || Boolean(state.practiceOffer);
  return action === 'practice' || action === 'skipPractice';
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
  // A pending invitation is a new reply, even when it shares the exercise's step.
  const storageKey =
    prefix + learnStepKey(session.state) + (session.state.practiceOffer ? ':offer' : '');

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
    if (text?.trim() && leavesReply(action, session.state)) {
      setPending({ text, action, version: session.version });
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
    if (pending?.version === session.version)
      advance(pending.action, pending.text).catch(() => undefined);
  }
  const discard = pending?.version === session.version ? { cancel, proceed } : undefined;
  return { field, storageKey, generation, navigate, discard };
}
