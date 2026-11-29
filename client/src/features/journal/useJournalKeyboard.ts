import { useEffect, useRef, useState, type RefObject } from 'react';
import { loadKeyboard, type KeyboardRuntime } from './journalKeyboardRuntime';
import { useKeyboardMode } from './journalKeyboardPreference';

type Fields = {
  field: RefObject<HTMLTextAreaElement | null>;
  list: RefObject<HTMLDivElement | null>;
};
type Lifetime = {
  cancelled: boolean;
  composing: boolean;
  timer?: ReturnType<typeof setTimeout>;
  attached?: { dispose: () => void };
};

function updateAttachment(
  runtime: KeyboardRuntime,
  fields: Fields,
  lifetime: Lifetime,
  current: string
) {
  if (current === 'ready') {
    if (lifetime.attached || lifetime.composing) return;
    const { field, list } = fields;
    if (field.current && list.current)
      Object.assign(lifetime, { attached: runtime.attach(field.current, list.current) });
  }
  if (current !== 'ready') {
    lifetime.attached?.dispose();
    Object.assign(lifetime, { attached: undefined });
  }
}

function poll(
  runtime: KeyboardRuntime,
  fields: Fields,
  lifetime: Lifetime,
  notify: (state: string) => void
) {
  if (lifetime.cancelled) return;
  const current = runtime.readiness().state;
  notify(current);
  updateAttachment(runtime, fields, lifetime, current);
  Object.assign(lifetime, {
    timer: setTimeout(
      () => poll(runtime, fields, lifetime, notify),
      current === 'loading' || current === 'recovering' ? 200 : 1000
    ),
  });
}

function watchComposition(input: HTMLTextAreaElement | null, lifetime: Lifetime) {
  const begin = () => {
    Object.assign(lifetime, { composing: true });
  };
  const end = () => {
    Object.assign(lifetime, { composing: false });
  };
  input?.addEventListener('compositionstart', begin);
  input?.addEventListener('compositionend', end);
  return () => {
    input?.removeEventListener('compositionstart', begin);
    input?.removeEventListener('compositionend', end);
  };
}

function connect(fields: Fields, notify: (state: string) => void, retry: boolean) {
  const lifetime: Lifetime = { cancelled: false, composing: false };
  const unwatch = watchComposition(fields.field.current, lifetime);
  notify('loading');
  loadKeyboard()
    .then(async (runtime) => {
      if (lifetime.cancelled) return;
      if (retry && runtime.readiness().state === 'error') await runtime.retry();
      poll(runtime, fields, lifetime, notify);
    })
    .catch(() => {
      if (!lifetime.cancelled) notify('error');
    });
  return () => {
    lifetime.cancelled = true;
    unwatch();
    clearTimeout(lifetime.timer);
    lifetime.attached?.dispose();
  };
}

export default function useJournalKeyboard(
  field: Fields['field'],
  list: Fields['list'],
  disabled: boolean
) {
  const mode = useKeyboardMode();
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const previous = useRef(state);
  useEffect(() => {
    if (mode !== 'built-in' || disabled) return undefined;
    return connect({ field, list }, setState, attempt > 0);
  }, [mode, disabled, attempt, field, list]);
  useEffect(() => {
    const prepared = previous.current === 'loading' && state === 'ready';
    previous.current = state;
    const input = field.current;
    if (!prepared || mode !== 'built-in' || state !== 'ready' || document.activeElement !== input)
      return;
    // Chrome can retain the readonly input context after the preparation gate
    // opens. Refresh an already-focused field without scrolling or stealing focus.
    input?.blur();
    input?.focus({ preventScroll: true });
  }, [mode, state, field]);
  return {
    mode,
    state,
    blocking: mode === 'built-in' && state === 'loading',
    retry: () => setAttempt((value) => value + 1),
  };
}
