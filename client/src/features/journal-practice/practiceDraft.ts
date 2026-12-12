import { useState } from 'react';
import type { PracticeSession } from './types';

export function readPracticeDraft<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function savePracticeDraft(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Keep the visible draft if session storage is unavailable. */
  }
}
export function draftStep(session: PracticeSession, message: boolean) {
  const { turns, topicIndex } = session.state;
  const question = [...turns].reverse().find((turn) => turn.kind === 'question')?.id ?? 'teaching';
  return `${topicIndex}:${question}:${message}`;
}

function draftKey(owner: string, session: string, step: string) {
  return `convolab:journal-practice:${owner}:${session}:${step}`;
}

export function clearRetriedDraft(owner: string, session: string, step: string, sent?: string) {
  const key = draftKey(owner, session, step);
  if (readPracticeDraft<string | null>(key, null) === sent) savePracticeDraft(key, '');
}

export function usePracticeDraft(owner: string, session: string, step: string) {
  const key = draftKey(owner, session, step);
  const [text, update] = useState(() => readPracticeDraft(key, ''));
  return {
    text,
    setText(value: string) {
      savePracticeDraft(key, value);
      update(value);
    },
  };
}
