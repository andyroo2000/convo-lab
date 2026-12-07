import { useCallback, useRef, useState } from 'react';
import { saveClozePolicy, type ClozePolicy } from '../lib/clozePolicyApi';
import useClozePolicyLoad, { clozePolicyError } from './useClozePolicyLoad';

export default function useClozePolicy(targetId: string) {
  const { target, setTarget, loading, error, setError, reload } = useClozePolicyLoad(targetId);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const inFlight = useRef(false);
  const save = useCallback(
    async (settings: ClozePolicy) => {
      if (!target || inFlight.current) return;
      inFlight.current = true;
      setSaving(true);
      setError(null);
      setSaved(false);
      try {
        const response = await saveClozePolicy(target.id, target.policyVersion ?? 0, settings);
        setTarget(response.target);
        setSaved(true);
      } catch (failure) {
        setError(clozePolicyError(failure));
      } finally {
        inFlight.current = false;
        setSaving(false);
      }
    },
    [target, setError, setTarget]
  );
  return {
    target,
    busy: loading || saving,
    error,
    saved,
    save,
    reload: () => {
      setSaved(false);
      reload();
    },
  };
}
