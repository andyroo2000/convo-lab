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
  const [initial] = useState(() => read(key));
  const [failed, setFailed] = useState(initial.failed);
  const [value, setValue] = useState(initial.draft?.value ?? text);
  const stale = initial.draft != null && initial.draft.base !== base;
  function edit(next: string) {
    setValue(next);
    setFailed(!write(key, next === text ? null : JSON.stringify({ base, value: next })));
  }
  function discard() {
    const ok = write(key, null);
    setFailed(!ok);
    return ok;
  }
  return { value, edit, stale, failed, discard, recovered: initial.draft != null };
}
