import { useCallback, useEffect, useState } from 'react';
import { ulid } from 'ulid';
import { beginClozeActivity } from '../lib/clozeActivityApi';
import useClozePilotRequest from './useClozePilotRequest';
import { actOnClozePilot, beginClozePilot, type ClozePilotAction } from '../lib/clozePilotApi';

export default function useClozePilot(targetId: string) {
  const [practice, setPractice] = useState(false);
  const { view, busy, error, retry, run, reset } = useClozePilotRequest();

  useEffect(() => {
    reset();
    setPractice(false);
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
        setPractice(response.attempt?.status === 'practice');
        return action === 'reveal' ? response : beginClozePilot(targetId);
      });
    },
    [view, retry, run, targetId]
  );

  const practise = (cardId: string) => {
    const id = ulid().toLowerCase();
    setPractice(false);
    return run(() => beginClozeActivity(targetId, id, { kind: 'practice', cardId }));
  };

  return {
    practise,
    view,
    busy,
    error,
    retry,
    practice,
    act,
    refresh: () => run(() => beginClozePilot(targetId)),
  };
}
