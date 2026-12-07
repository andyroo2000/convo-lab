import { ulid } from 'ulid';
import { useCallback, useEffect, useRef, useState } from 'react';
import { beginClozeActivity } from '../lib/clozeActivityApi';
import {
  changeClozeContext,
  getClozeContexts,
  type ClozeContextChange,
  type ClozeContext,
  type ClozeContextWorkspace,
} from '../lib/clozeContextApi';

const errorMessage = (failure: unknown) =>
  failure instanceof Error ? failure.message : String(failure);
function replaceContext(previous: ClozeContextWorkspace | null, context: ClozeContext) {
  if (!previous) return null;
  return {
    ...previous,
    contexts: [...previous.contexts.filter((item) => item.id !== context.id), context],
  };
}

function useClozeContextLoader(targetId: string) {
  const [workspace, setWorkspace] = useState<ClozeContextWorkspace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const previewIdentity = useRef<string | null>(null);

  const reload = useCallback(async () => {
    const { current } = generation;
    try {
      const result = await getClozeContexts(targetId);
      if (current !== generation.current) return null;
      previewIdentity.current ??= ulid().toLowerCase();
      await beginClozeActivity(targetId, previewIdentity.current, { kind: 'preview' });
      if (current === generation.current) {
        previewIdentity.current = null;
        setWorkspace(result);
        setError(null);
        return result;
      }
    } catch (failure) {
      if (current === generation.current) setError(errorMessage(failure));
    }
    return null;
  }, [targetId]);

  useEffect(() => {
    reload();
    return () => {
      generation.current += 1;
    };
  }, [reload]);

  return { workspace, setWorkspace, error, setError, generation, reload };
}

export default function useClozeContexts(targetId: string) {
  const { workspace, setWorkspace, error, setError, generation, reload } =
    useClozeContextLoader(targetId);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const change = useCallback(
    async (contextId: string, payload: ClozeContextChange) => {
      if (inFlight.current) return null;
      const { current } = generation;
      inFlight.current = true;
      setBusy(true);
      setError(null);
      try {
        const { context } = await changeClozeContext(targetId, contextId, payload);
        if (current !== generation.current) return null;
        setWorkspace((previous) => replaceContext(previous, context));
        return context;
      } catch (failure) {
        if (current === generation.current) setError(errorMessage(failure));
        return null;
      } finally {
        inFlight.current = false;
        if (current === generation.current) setBusy(false);
      }
    },
    [targetId, generation, setError, setWorkspace]
  );

  return { workspace, busy, error, reload, change };
}
