import { useEffect, useState } from 'react';
import { ulid } from 'ulid';
import {
  generationPending,
  getClozeGeneration,
  startClozeGeneration,
  type ClozeGeneration,
  type ClozeGenerationKind,
  type ClozeGenerationRequest,
} from '../lib/clozeGenerationApi';
import { readClozeGeneration, storeClozeGeneration } from '../lib/clozeGenerationStorage';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Mount with key=contextId: each example keeps its own resumable generation request.
export default function useClozeGeneration(target: string, context: string) {
  const [request, setRequest] = useState<ClozeGenerationRequest | null>(() =>
    readClozeGeneration(target, context)
  );
  const [generation, setGeneration] = useState<ClozeGeneration | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!request) return undefined;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const accept = (result: ClozeGeneration) => {
      if (!active) return;
      setGeneration(result);
      setError(null);
    };
    const poll = async () => {
      try {
        const result = await getClozeGeneration(target, context, request.id);
        accept(result.generation);
        if (active && generationPending(result.generation)) timer = setTimeout(poll, 1500);
      } catch (failure) {
        if (active) setError(message(failure));
      }
    };
    startClozeGeneration(target, context, request).then(
      ({ generation: result }) => {
        accept(result);
        if (active && generationPending(result)) timer = setTimeout(poll, 1500);
      },
      (failure: unknown) => {
        if (active) setError(message(failure));
      }
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [target, context, request, retry]);

  const start = (expectedVersion: number, kind: ClozeGenerationKind) => {
    const next = { id: ulid().toLowerCase(), expectedVersion, kind };
    storeClozeGeneration(target, context, next);
    setGeneration(null);
    setError(null);
    setRequest(next);
  };
  const clear = () => {
    storeClozeGeneration(target, context, null);
    setRequest(null);
    setGeneration(null);
    setError(null);
  };
  return { generation, error, request, start, clear, retry: () => setRetry((count) => count + 1) };
}
