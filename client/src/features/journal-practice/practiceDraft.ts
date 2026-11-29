import { useState } from 'react';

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
export function usePracticeDraft(owner: string, session: string, step: string) {
  const key = `convolab:journal-practice:${owner}:${session}:${step}`;
  const [text, update] = useState(() => readPracticeDraft(key, ''));
  return {
    text,
    setText(value: string) {
      savePracticeDraft(key, value);
      update(value);
    },
  };
}
