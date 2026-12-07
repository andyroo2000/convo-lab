import { useEffect, useRef, useState } from 'react';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { getStudyCards } from './useStudy';

export default function useClozeConversionSearch() {
  const [query, updateQuery] = useState('');
  const [cards, setCards] = useState<StudyCardSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current += 1;
    },
    []
  );
  const search = async (more = false) => {
    generation.current += 1;
    const request = generation.current;
    setBusy(true);
    setError(null);
    try {
      const response = await getStudyCards({ q: query, limit: 30, cursor: more ? cursor : null });
      if (request !== generation.current) return;
      const eligible = response.items.filter(
        (card) => !card.clozeTargetId && ['cloze', 'recognition'].includes(card.cardType)
      );
      setCards((previous) => (more ? [...previous, ...eligible] : eligible));
      setCursor(response.nextCursor ?? null);
    } catch (failure) {
      if (request === generation.current) setError(String(failure));
    } finally {
      if (request === generation.current) setBusy(false);
    }
  };
  const setQuery = (value: string) => {
    generation.current += 1;
    updateQuery(value);
    setCursor(null);
    setCards([]);
    setBusy(false);
  };
  return { query, setQuery, cards, cursor, busy, error, search };
}
