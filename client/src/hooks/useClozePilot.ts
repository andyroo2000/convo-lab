import { useCallback, useEffect } from 'react';
import useClozePilotRequest from './useClozePilotRequest';
import { actOnClozePilot, beginClozePilot, type ClozePilotAction } from '../lib/clozePilotApi';

export default function useClozePilot(targetId: string) {
  const { view, busy, error, retry, run, reset } = useClozePilotRequest();

  useEffect(() => {
    reset();
    run(() => beginClozePilot(targetId));
    return reset;
  }, [targetId, run, reset]);

  const act = useCallback(
    async (action: ClozePilotAction) => {
      const attempt = view?.attempt;
      if (!attempt || retry) return;
      await run(async (isCurrent) => {
        const response = await actOnClozePilot(targetId, attempt.id, action);
        if (!isCurrent()) return response;
        return action === 'reveal' ? response : beginClozePilot(targetId);
      });
    },
    [view, retry, run, targetId]
  );

  return { view, busy, error, retry, act, refresh: () => run(() => beginClozePilot(targetId)) };
}
