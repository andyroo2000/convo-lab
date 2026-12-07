import { useCallback, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { ClozePlayback } from '../lib/clozePlaybackApi';
import ClozePlaybackQueue from '../lib/clozePlaybackQueue';
import type { AuthoringExposure } from '../lib/clozeAuthoringActivity';

export default function useClozePlayback() {
  const { user } = useAuth();
  const owner = user ? String(user.id) : null;
  const queue = useMemo(() => new ClozePlaybackQueue(), []);
  queue.setOwner(owner);
  useEffect(() => {
    queue.activate();
    return () => queue.deactivate();
  }, [queue]);
  const flush = useCallback(() => queue.flush(owner), [queue, owner]);
  const enqueue = useCallback(
    (targetId: string, attemptId: string, surface: ClozePlayback['surface']) => {
      queue.enqueue(owner, { targetId, attemptId, surface });
    },
    [queue, owner]
  );
  const enqueueActivity = useCallback(
    (exposure: AuthoringExposure) => queue.enqueueActivity(owner, exposure),
    [queue, owner]
  );
  return { flush, enqueue, enqueueActivity };
}
