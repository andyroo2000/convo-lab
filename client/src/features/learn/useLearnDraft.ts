import useChatDraft from '../journal-practice/useChatDraft';

interface Draft {
  text: string;
}

function readDraft(key: string): Draft | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof saved?.text !== 'string') return undefined;
    return { text: saved.text };
  } catch {
    return undefined;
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
  if (readDraft(storageKey)?.text === sent) writeDraft(storageKey, '');
}

export default function useLearnDraft(storageKey: string, suggestYes = false) {
  // An explicitly cleared draft is different from an untouched check-in.
  const initial = suggestYes ? 'Yes' : '';
  const read = (key: string) => readDraft(key)?.text ?? initial;
  const draft = useChatDraft(storageKey, read, writeDraft, initial);
  const suggested = suggestYes && draft.text === initial && !readDraft(storageKey);
  return { ...draft, suggested };
}
