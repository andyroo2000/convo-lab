import { useCallback, useRef, useState } from 'react';
import type { ClozePilotResponse } from '../lib/clozePilotApi';

export default function useClozePilotRequest() {
  const [view, setView] = useState<ClozePilotResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<(() => Promise<void>) | null>(null);
  const inFlight = useRef(false);
  const generation = useRef(0);

  const run = useCallback(
    async (
      operation: (isCurrent: () => boolean) => Promise<ClozePilotResponse>,
      retryOperation?: () => Promise<void>
    ) => {
      if (inFlight.current) return;
      inFlight.current = true;
      const { current } = generation;
      setBusy(true);
      setError(null);
      setRetry(null);
      try {
        const response = await operation(() => generation.current === current);
        if (generation.current === current) setView(response);
      } catch (failure) {
        if (generation.current === current) {
          setError(failure instanceof Error ? failure.message : 'Request failed');
          // Preserve the exact attempt and action after an ambiguous transport failure.
          setRetry(() => retryOperation ?? (() => run(operation)));
        }
      } finally {
        if (generation.current === current) {
          inFlight.current = false;
          setBusy(false);
        }
      }
    },
    []
  );

  const reset = useCallback(() => {
    generation.current += 1;
    inFlight.current = false;
    setView(null);
  }, []);
  return { view, busy, error, retry, run, reset };
}
