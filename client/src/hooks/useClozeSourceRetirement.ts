import { useEffect, useRef, useState } from 'react';
import { ulid } from 'ulid';
import type { ClozeContext } from '../lib/clozeContextApi';
import {
  previewClozeSourceRetirement,
  type ClozeSourceRetirement,
} from '../lib/clozeSourceRetirement';

function retirementError(failure: unknown) {
  return failure instanceof Error ? failure.message : String(failure);
}

export default function useClozeSourceRetirement(context: ClozeContext) {
  const [plan, setPlan] = useState<ClozeSourceRetirement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const previewId = useRef(ulid().toLowerCase());
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const preview = async () => {
    const { draft } = context;
    if (!draft?.source_card_id || draft.source_revision === undefined) return;
    setPlan(null);
    setLoading(true);
    setError(null);
    try {
      const result = await previewClozeSourceRetirement(
        context.targetId,
        draft.source_card_id,
        draft.source_revision,
        previewId.current
      );
      if (alive.current) {
        setPlan(result);
        previewId.current = ulid().toLowerCase();
      }
    } catch (failure) {
      if (alive.current) setError(retirementError(failure));
    } finally {
      if (alive.current) setLoading(false);
    }
  };
  return { plan, loading, error, preview };
}
