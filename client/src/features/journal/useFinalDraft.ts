import { useState } from 'react';
import { z } from 'zod';

const draftSchema = z.object({ base: z.string(), value: z.string().max(30000) });
function read(key: string) {
  try {
    const data = localStorage.getItem(key);
    return { draft: data ? draftSchema.parse(JSON.parse(data)) : null, failed: false };
  } catch {
    return { draft: null, failed: true };
  }
}
function write(key: string, data: string | null) {
  try {
    if (data === null) localStorage.removeItem(key);
    else localStorage.setItem(key, data);
    return true;
  } catch {
    return false;
  }
}
export default function useFinalDraft(key: string, base: string, text: string) {
  const [initial] = useState(() => {
    const { draft, failed } = read(key);
    if (!draft || draft.value === text) return { base, value: text, failed, recovered: false };
    return { ...draft, failed, recovered: true };
  });
  const [failed, setFailed] = useState(initial.failed);
  const [value, setValue] = useState(initial.value);
  const stale = initial.base !== base;
  function edit(next: string) {
    if (stale) return;
    setValue(next);
    setFailed(!write(key, next === text ? null : JSON.stringify({ base, value: next })));
  }
  function discard() {
    const ok = write(key, null);
    setFailed(!ok);
    return ok;
  }
  return { value, edit, stale, failed, discard, recovered: initial.recovered };
}
