import type { ClozeGenerationRequest } from './clozeGenerationApi';

const storageKey = (target: string, context: string) => `cloze-generation:${target}:${context}`;
export function readClozeGeneration(
  target: string,
  context: string
): ClozeGenerationRequest | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(target, context)) ?? 'null');
    if (!value || typeof value.id !== 'string') return null;
    if (!/^[0-9a-hjkmnp-tv-z]{26}$/.test(value.id)) return null;
    if (!['speech', 'reading'].includes(value.kind)) return null;
    if (!Number.isInteger(value.expectedVersion) || value.expectedVersion < 0) return null;
    return { id: value.id, kind: value.kind, expectedVersion: value.expectedVersion };
  } catch {
    return null;
  }
}

export function storeClozeGeneration(
  target: string,
  context: string,
  request: ClozeGenerationRequest | null
) {
  try {
    const key = storageKey(target, context);
    if (request) localStorage.setItem(key, JSON.stringify(request));
    else localStorage.removeItem(key);
  } catch {
    /* Generation still works when browser storage is unavailable. */
  }
}
