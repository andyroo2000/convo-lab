import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ulid } from 'ulid';
import type { StudySessionGrade } from '../components/study/studySessionWrapUpModel';
import { beginClozeActivity } from '../lib/clozeActivityApi';
import useClozePlayback from './useClozePlayback';
import {
  useStudyGradeConfirmation,
  type StudyGradeConfirmation,
} from './useStudyGradeConfirmation';
import useClozePilotRequest from './useClozePilotRequest';
import {
  actOnClozePilot,
  beginClozePilot,
  type ClozePilotAction,
  type ClozePilotResponse,
  type ClozeLessonScope,
} from '../lib/clozePilotApi';

export const isClozeGrade = (action: ClozePilotAction | 'skip'): action is StudySessionGrade =>
  ['again', 'hard', 'good', 'easy'].includes(action);

export interface ClozeReviewOptions {
  gradeConfirmation?: ReturnType<typeof useStudyGradeConfirmation>;
  cardId?: string;
  practiceMode?: boolean;
  lessonRetry?: { priorAttemptId: string; contextId: string | null };
  lessonPhase?: 'preview' | 'quiz';
  lessonScope?: ClozeLessonScope;
  onComplete?: (
    response: ClozePilotResponse,
    action: ClozePilotAction | 'skip',
    actedAt?: number
  ) => Promise<void>;
}

const finishAction = async (
  response: ClozePilotResponse,
  action: ClozePilotAction,
  next: {
    actedAt: number;
    complete: ClozeReviewOptions['onComplete'];
    begin: () => Promise<ClozePilotResponse>;
  }
) => {
  if (action === 'reveal') return response;
  if (next.complete) {
    await next.complete(response, action, next.actedAt);
    return response;
  }
  return next.begin();
};

function usePracticeActivity(targetId: string, options: ClozeReviewOptions) {
  const { cardId, practiceMode, lessonRetry } = options;
  return useMemo(() => {
    if (!lessonRetry && !practiceMode) return null;
    // Network retries reuse this ID, but restoring a card via Undo starts fresh.
    return {
      targetId,
      cardId,
      activityId: ulid().toLowerCase(),
      contextId: lessonRetry?.contextId,
    };
  }, [targetId, cardId, practiceMode, lessonRetry]);
}

function useClozeBegin(targetId: string, options: ClozeReviewOptions) {
  const { cardId, lessonPhase } = options;
  const pileId = options.lessonScope?.pileId;
  const cohortId = options.lessonScope?.cohortId;
  const practice = usePracticeActivity(targetId, options);
  return useCallback(async () => {
    if (practice) {
      return beginClozeActivity(practice.targetId, practice.activityId, {
        kind: 'practice',
        cardId: practice.cardId,
        contextId: practice.contextId ?? undefined,
      });
    }
    const response = await (lessonPhase
      ? beginClozePilot(targetId, cardId, { scope: { pileId, cohortId } })
      : beginClozePilot(targetId, cardId));
    if (lessonPhase === 'preview' && response.attempt?.status === 'started') {
      return actOnClozePilot(targetId, response.attempt.id, 'reveal');
    }
    return response;
  }, [targetId, cardId, practice, lessonPhase, pileId, cohortId]);
}

function recordPlayback(
  playback: Pick<ReturnType<typeof useClozePlayback>, 'flush' | 'enqueue'>,
  review: { targetId: string; attemptId: string | undefined; unavailable: boolean },
  surface: 'prompt' | 'answer'
) {
  if (!review.attemptId || review.unavailable)
    throw new Error('Wait for the current review action before playing audio.');
  playback.enqueue(review.targetId, review.attemptId, surface);
  // Playback keeps the user gesture; failures remain durable for the next action's retry.
  playback.flush().catch(() => {});
}

async function continueReview(
  view: ClozePilotResponse,
  complete: ClozeReviewOptions['onComplete']
) {
  await complete?.(view, 'skip');
  return view;
}

function useClozeAction(
  targetId: string,
  request: ReturnType<typeof useClozePilotRequest>,
  flow: {
    begin: () => Promise<ClozePilotResponse>;
    flush: () => Promise<void>;
    completed: React.MutableRefObject<ClozeReviewOptions['onComplete']>;
    setPractice: (practice: boolean) => void;
  }
) {
  const { view, retry, run } = request;
  const { begin, flush, completed, setPractice } = flow;
  return useCallback(
    async (
      action: ClozePilotAction,
      actedAt: number,
      holdResult: StudyGradeConfirmation['holdResult'] = (pending) => pending,
      retryGrade?: () => Promise<void>
    ) => {
      const attempt = view?.attempt;
      if (!attempt || retry) return;
      await run(async (isCurrent) => {
        await flush();
        if (!isCurrent()) throw new Error('The study session changed.');
        const pending = actOnClozePilot(targetId, attempt.id, action);
        const response = await holdResult(pending);
        if (!isCurrent()) return response;
        setPractice(response.attempt?.status === 'practice');
        return finishAction(response, action, { complete: completed.current, begin, actedAt });
      }, retryGrade);
    },
    [view, retry, run, targetId, begin, flush, completed, setPractice]
  );
}

export default function useClozePilot(targetId: string, options: ClozeReviewOptions = {}) {
  const completed = useRef(options.onComplete);
  completed.current = options.onComplete;
  const rawBegin = useClozeBegin(targetId, options);
  const { flush, enqueue } = useClozePlayback();
  const begin = useCallback(async () => {
    await flush();
    return rawBegin();
  }, [flush, rawBegin]);
  const [practice, setPractice] = useState(false);
  const request = useClozePilotRequest();
  const { view, busy, error, retry, run, reset } = request;

  useEffect(() => {
    reset();
    setPractice(false);
    run(begin);
    return reset;
  }, [begin, run, reset]);

  const send = useClozeAction(targetId, request, { begin, flush, completed, setPractice });

  const standaloneConfirmation = useStudyGradeConfirmation(true, view?.attempt?.id);
  const { selectedGrade, confirm } = options.gradeConfirmation ?? standaloneConfirmation;
  const act = (action: ClozePilotAction) => {
    const actedAt = Date.now();
    if (!isClozeGrade(action)) return send(action, actedAt);
    const submitGrade = (): Promise<void> =>
      confirm(action, (confirmation) =>
        send(action, actedAt, confirmation.holdResult, submitGrade)
      );
    return submitGrade();
  };

  const practise = (practiceCardId: string) => {
    const id = ulid().toLowerCase();
    setPractice(false);
    return run(() =>
      beginClozeActivity(targetId, id, { kind: 'practice', cardId: practiceCardId })
    );
  };

  return {
    beforePlayback: (surface: 'prompt' | 'answer') =>
      recordPlayback(
        { flush, enqueue },
        { targetId, attemptId: view?.attempt?.id, unavailable: Boolean(busy || retry) },
        surface
      ),
    practise,
    continueQueue: () => view && run(() => continueReview(view, completed.current)),
    view,
    busy,
    error,
    retry,
    practice,
    selectedGrade,
    act,
    refresh: () => run(begin),
  };
}
