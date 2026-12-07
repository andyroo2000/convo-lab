import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ulid } from 'ulid';
import { beginClozeActivity } from '../lib/clozeActivityApi';
import useClozePilotRequest from './useClozePilotRequest';
import {
  actOnClozePilot,
  beginClozePilot,
  type ClozePilotAction,
  type ClozePilotResponse,
} from '../lib/clozePilotApi';

export interface ClozeReviewOptions {
  cardId?: string;
  practiceMode?: boolean;
  onComplete?: (response: ClozePilotResponse, action: ClozePilotAction | 'skip') => Promise<void>;
}

const finishAction = async (
  response: ClozePilotResponse,
  action: ClozePilotAction,
  next: { complete: ClozeReviewOptions['onComplete']; begin: () => Promise<ClozePilotResponse> }
) => {
  if (action === 'reveal') return response;
  if (next.complete) {
    await next.complete(response, action);
    return response;
  }
  return next.begin();
};

function useClozeBegin(targetId: string, options: ClozeReviewOptions) {
  const { cardId, practiceMode = false } = options;
  const practiceId = useMemo(
    () => ({ targetId, cardId, id: ulid().toLowerCase() }),
    [targetId, cardId]
  );
  return useCallback(
    () =>
      practiceMode
        ? beginClozeActivity(targetId, practiceId.id, { kind: 'practice', cardId })
        : beginClozePilot(targetId, cardId),
    [targetId, cardId, practiceMode, practiceId]
  );
}

export default function useClozePilot(targetId: string, options: ClozeReviewOptions = {}) {
  const completed = useRef(options.onComplete);
  completed.current = options.onComplete;
  const begin = useClozeBegin(targetId, options);
  const [practice, setPractice] = useState(false);
  const { view, busy, error, retry, run, reset } = useClozePilotRequest();

  useEffect(() => {
    reset();
    setPractice(false);
    run(begin);
    return reset;
  }, [begin, run, reset]);

  const act = useCallback(
    async (action: ClozePilotAction) => {
      const attempt = view?.attempt;
      if (!attempt || retry) return;
      await run(async (isCurrent) => {
        const response = await actOnClozePilot(targetId, attempt.id, action);
        if (!isCurrent()) return response;
        setPractice(response.attempt?.status === 'practice');
        return finishAction(response, action, { complete: completed.current, begin });
      });
    },
    [view, retry, run, targetId, begin]
  );

  const practise = (practiceCardId: string) => {
    const id = ulid().toLowerCase();
    setPractice(false);
    return run(() =>
      beginClozeActivity(targetId, id, { kind: 'practice', cardId: practiceCardId })
    );
  };

  return {
    practise,
    continueQueue: () =>
      view &&
      run(async () => {
        await completed.current?.(view, 'skip');
        return view;
      }),
    view,
    busy,
    error,
    retry,
    practice,
    act,
    refresh: () => run(begin),
  };
}
