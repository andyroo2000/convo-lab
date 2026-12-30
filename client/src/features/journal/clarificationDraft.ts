import type { JournalClarification } from './journalClarification';

export function clarificationKey(scope: string, state: JournalClarification | null) {
  const owner = scope.startsWith('convolab:journal-answer:')
    ? scope
    : `convolab:journal-answer:${scope}`;
  return `${owner}:meaning:${state?.id}:${state?.sourceVersion}:${state?.question?.id}`;
}
export function readClarification(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}
export function writeClarification(key: string, text: string) {
  try {
    if (text) localStorage.setItem(key, text);
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function clearAnswered(scope: string, pending: { state: JournalClarification } | null) {
  if (pending) writeClarification(clarificationKey(scope, pending.state), '');
}
