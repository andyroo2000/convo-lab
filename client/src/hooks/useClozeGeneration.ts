import { useEffect, useState } from 'react';
import { ulid } from 'ulid';
import type { ClozeContext, ClozeContextContent } from '../lib/clozeContextApi';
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

type ReadyContext = ClozeContext & { draft: ClozeContextContent };

function isCurrentDraft(
  example: ClozeContext | undefined,
  target: string,
  job: ClozeGeneration
): example is ReadyContext {
  return (
    example?.targetId === target &&
    example.id === job.contextId &&
    example.editorVersion === job.expectedVersion + 1 &&
    !example.removedAt &&
    Boolean(example.draft?.sentence?.trim())
  );
}

function matchesRequest(job: ClozeGeneration, context: string, request: ClozeGenerationRequest) {
  return (
    job.id === request.id &&
    job.kind === request.kind &&
    job.contextId === context &&
    job.expectedVersion === request.expectedVersion
  );
}

interface GenerationResult {
  generation: ClozeGeneration;
  context?: ClozeContext;
}

function checkedResult(
  { generation, context }: GenerationResult,
  targetId: string,
  contextId: string,
  request: ClozeGenerationRequest
): { generation: ClozeGeneration; readyContext: ReadyContext | null } {
  if (matchesRequest(generation, contextId, request)) {
    if (generation.status !== 'ready') return { generation, readyContext: null };
    if (isCurrentDraft(context, targetId, generation)) return { generation, readyContext: context };
  }
  return { generation: { ...generation, status: 'stale' }, readyContext: null };
}

// Mount with key=contextId: each example keeps its own resumable generation request.
export default function useClozeGeneration(target: string, context: string) {
  const [request, setRequest] = useState<ClozeGenerationRequest | null>(() =>
    readClozeGeneration(target, context)
  );
  const [result, setResult] = useState<ReturnType<typeof checkedResult> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!request) return undefined;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = () => getClozeGeneration(target, context, request.id);
    const begin = async () => {
      const response = await startClozeGeneration(target, context, request);
      // The idempotent POST may resume a completed job. Only GET returns its draft.
      if (!active || response.generation.status !== 'ready') return response;
      return matchesRequest(response.generation, context, request) ? poll() : response;
    };
    const load = async (fetchResult: () => Promise<GenerationResult>) => {
      try {
        const response = await fetchResult();
        if (!active) return;
        const checked = checkedResult(response, target, context, request);
        setResult(checked);
        setError(null);
        if (generationPending(checked.generation)) timer = setTimeout(() => load(poll), 1500);
      } catch (failure) {
        if (active) setError(message(failure));
      }
    };
    load(begin);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [target, context, request, retry]);

  const start = (expectedVersion: number, kind: ClozeGenerationKind) => {
    const next = { id: ulid().toLowerCase(), expectedVersion, kind };
    storeClozeGeneration(target, context, next);
    setResult(null);
    setError(null);
    setRequest(next);
  };
  const clear = () => {
    storeClozeGeneration(target, context, null);
    setRequest(null);
    setResult(null);
    setError(null);
  };
  return {
    generation: result?.generation ?? null,
    readyContext: result?.readyContext ?? null,
    error,
    request,
    start,
    clear,
    retry: () => setRetry((count) => count + 1),
  };
}
