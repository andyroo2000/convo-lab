import { useEffect, useRef, useState } from 'react';
import { ulid } from 'ulid';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import loadClozePolicyCards from '../lib/clozePolicyCards';

export default function useClozePolicyCards(targetId: string, ids: string[]) {
  const [details, setDetails] = useState<StudyCardSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewId = useRef(ulid().toLowerCase());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const show = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const cards = await loadClozePolicyCards(targetId, ids, previewId.current);
      if (alive.current) setDetails(cards);
    } catch (failure) {
      if (alive.current) setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      if (alive.current) setLoading(false);
    }
  };
  return { details, loading, error, show };
}
