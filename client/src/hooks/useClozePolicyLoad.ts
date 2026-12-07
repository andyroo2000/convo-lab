import { useEffect, useState } from 'react';
import { listClozePilotTargets, type ClozePilotTarget } from '../lib/clozePilotApi';

export const clozePolicyError = (failure: unknown) =>
  failure instanceof Error ? failure.message : 'Request failed';

export default function useClozePolicyLoad(targetId: string) {
  const [target, setTarget] = useState<ClozePilotTarget | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setTarget(null);
    setError(null);
    listClozePilotTargets()
      .then((response) => {
        if (!active) return;
        const next = response.targets.find((item) => item.id === targetId);
        if (!next) throw new Error('Word not found');
        setTarget(next);
      })
      .catch((failure: unknown) => {
        if (active) setError(clozePolicyError(failure));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetId, reloadVersion]);
  return {
    target,
    setTarget,
    loading,
    error,
    setError,
    reload: () => setReloadVersion((value) => value + 1),
  };
}
