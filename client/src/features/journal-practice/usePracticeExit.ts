import { useRef, useState } from 'react';
import { clearRetriedDraft, draftStep } from './practiceDraft';
import type usePracticeSession from './usePracticeSession';
import type { PracticeAction, PracticeSession } from './types';

type Send = ReturnType<typeof usePracticeSession>['send'];
type Exit = { action: 'finish' | 'next' | 'another'; text: string; version: number };

const exits = new Set<PracticeAction>(['next', 'finish', 'another']);

function leavesQuestion(action: PracticeAction): action is Exit['action'] {
  return exits.has(action);
}

function unsentAnswer(
  action: PracticeAction,
  field: HTMLTextAreaElement | null,
  version: number
): Exit | undefined {
  if (!leavesQuestion(action)) return undefined;
  const text = field?.value;
  return text?.trim() ? { action, text, version } : undefined;
}

export default function usePracticeExit(owner: string, session: PracticeSession, send: Send) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [pending, setPending] = useState<Exit>();
  const guarded: Send = (action, input) => {
    const exit = unsentAnswer(action, field.current, session.version);
    if (!exit) return send(action, input);
    setPending(exit);
    return Promise.resolve(null);
  };
  function cancel() {
    setPending(undefined);
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }
  async function proceed(exit: Exit) {
    setPending(undefined);
    const result = await send(exit.action);
    if (result) clearRetriedDraft(owner, session.id, draftStep(session, false), exit.text);
  }
  const active = pending?.version === session.version ? pending : undefined;
  function confirm() {
    if (active) proceed(active).catch(() => undefined);
  }
  return { field, guarded, active, confirm, cancel };
}
