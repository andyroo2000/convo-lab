import { useEffect } from 'react';
import type { ClozePilotAction } from '../lib/clozePilotApi';

interface ShortcutOptions {
  enabled: boolean;
  revealed: boolean;
  act: (action: ClozePilotAction) => Promise<void>;
}

const isEditing = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(target.closest('button, input, textarea, select, [data-study-action-menu]'));

const shortcutAction = (event: KeyboardEvent, revealed: boolean): ClozePilotAction | undefined => {
  if (!revealed) return event.code === 'Space' ? 'reveal' : undefined;
  return ({ '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' } as const)[
    event.key as '1' | '2' | '3' | '4'
  ];
};

export default function useClozePilotShortcuts({ enabled, revealed, act }: ShortcutOptions) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || isEditing(event.target)) return;
      if ([event.metaKey, event.ctrlKey, event.altKey].some(Boolean)) return;
      const action = shortcutAction(event, revealed);
      if (!action) return;
      event.preventDefault();
      act(action);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [act, enabled, revealed]);
}
