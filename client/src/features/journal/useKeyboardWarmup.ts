import { useEffect } from 'react';
import { useKeyboardMode } from './journalKeyboardPreference';
import { loadKeyboard } from './journalKeyboardRuntime';

// Start after the signed-in app paints; respect each workspace’s document isolation policy.
export default function useKeyboardWarmup(enabled: boolean) {
  const mode = useKeyboardMode();
  useEffect(() => {
    if (!enabled || mode !== 'built-in') return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      loadKeyboard()
        .then(async (runtime) => {
          if (cancelled) return;
          if (window.crossOriginIsolated) runtime.readiness();
          else await runtime.prepareAssets?.();
        })
        .catch(() => {
          // The editor offers retry if this optional background preparation fails.
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, mode]);
}
