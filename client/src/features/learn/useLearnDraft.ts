import { useState } from 'react';

interface Draft {
  text: string;
}

function readDraft(key: string): Draft {
  const fallback: Draft = { text: '' };
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof saved?.text !== 'string') return fallback;
    return { text: saved.text };
  } catch {
    return fallback;
  }
}

export function clearLessonDrafts(prefix: string) {
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch {
    /* Storage may be unavailable; the visible composer still resets. */
  }
}

function writeDraft(key: string, text: string) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ text }));
  } catch {
    /* Keep the in-memory draft. */
  }
}

export function clearMatchingDraft(storageKey: string, sent: string) {
  if (readDraft(storageKey).text === sent) writeDraft(storageKey, '');
}

export default function useLearnDraft(storageKey: string) {
  const [text, update] = useState(() => readDraft(storageKey).text);
  return {
    text,
    setText(value: string) {
      writeDraft(storageKey, value);
      update(value);
    },
    clearSent(sent: string) {
      // A reply can arrive after changing steps or starting a different draft.
      clearMatchingDraft(storageKey, sent);
      update((current) => (current === sent ? '' : current));
    },
  };
}
