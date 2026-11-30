import { useMemo } from 'react';
import type { StudyCardSummary } from '@languageflow/shared/src/types';

import type { StudySessionResponse } from './useStudy';
import { hasPersistedFailure } from './studyReviewSessionUtils';
import batchQueueCounts from './studyBatchQueue';
import {
  buildStudySessionWrapUp,
  type StudySessionReviewRecord,
} from '../components/study/studySessionWrapUpModel';

interface UseStudyReviewSessionDerivedStateOptions {
  answeredCardIds: string[];
  currentIndex: number;
  focusMode: boolean;
  practiceCards: StudyCardSummary[] | null;
  practiceInitialCount: number;
  retriedBatchIds: ReadonlySet<string>;
  regenerateAudioError: unknown;
  session: StudySessionResponse | null;
  sessionCardCount: number;
  sessionKind: 'reviews' | 'lessons';
  sessionReviewRecords: StudySessionReviewRecord[];
  sessionWasEnded: boolean;
  updateCardError: unknown;
}

export interface StudySessionCounts {
  failedDue: number;
  newRemaining: number;
  reviewRemaining: number;
}

const sessionFailureIds = (records: StudySessionReviewRecord[]) => {
  const failures = new Set<string>();
  records.forEach(({ grade, cardBefore }) => {
    if (grade === 'again') failures.add(cardBefore.id);
    else failures.delete(cardBefore.id);
  });
  return failures;
};

export const deriveStudySessionCounts = (
  cards: StudyCardSummary[],
  answeredCardIds: string[],
  overviewFailedDueCount: number,
  { dueCount = 0, records = [] }: { dueCount?: number; records?: StudySessionReviewRecord[] } = {}
): StudySessionCounts => {
  const failures = sessionFailureIds(records);
  const loadedRetries = cards.filter(hasPersistedFailure);
  const currentDueFailures = loadedRetries.filter((card) => failures.has(card.id)).length;
  const answeredSet = new Set(answeredCardIds);
  const ordinaryCards = cards.filter(
    (card) => !hasPersistedFailure(card) && !answeredSet.has(card.id)
  );
  const newRemaining = ordinaryCards.filter((card) => card.state.queueState === 'new').length;
  const ordinaryDue = Math.max(dueCount, ordinaryCards.length - newRemaining);
  const retryDue = Math.max(overviewFailedDueCount, loadedRetries.length);
  return {
    failedDue: failures.size,
    newRemaining,
    reviewRemaining: ordinaryDue + Math.max(0, retryDue - currentDueFailures),
  };
};

const batchProgress = (total: number, remaining: number) => ({
  completed: Math.max(0, total - remaining),
  total: Math.max(total, remaining),
});

export const calculateStudySessionProgress = (
  options: Pick<
    UseStudyReviewSessionDerivedStateOptions,
    | 'answeredCardIds'
    | 'practiceCards'
    | 'practiceInitialCount'
    | 'session'
    | 'sessionCardCount'
    | 'sessionKind'
    | 'sessionReviewRecords'
  >,
  counts: StudySessionCounts
) => {
  if (options.practiceCards) {
    return batchProgress(options.practiceInitialCount, options.practiceCards.length);
  }
  const cards = options.session?.cards ?? [];
  if (options.sessionKind === 'lessons') {
    return batchProgress(options.sessionCardCount, cards.length);
  }
  const completedIds = new Set(options.answeredCardIds);
  options.sessionReviewRecords.forEach(({ grade, cardBefore }) => {
    if (grade === 'again') completedIds.delete(cardBefore.id);
    else completedIds.add(cardBefore.id);
  });
  cards.forEach((card) => completedIds.delete(card.id));
  const remaining = counts.failedDue + counts.reviewRemaining + counts.newRemaining;
  return { completed: completedIds.size, total: completedIds.size + remaining };
};

const mutationErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message;
  return error ? fallback : null;
};

const getMutationErrorMessage = (audioError: unknown, updateError: unknown) => {
  if (audioError instanceof Error) return audioError.message;
  if (updateError instanceof Error) return updateError.message;
  return (
    mutationErrorMessage(audioError, 'Audio regeneration failed.') ??
    mutationErrorMessage(updateError, 'Card update failed.')
  );
};

// Historical failures scheduled for later are outside this session.
const failedQueueCount = (overview?: StudySessionResponse['overview']) =>
  overview?.failedDueCount ?? 0;

const hasReviewQueueWork = (cards: StudyCardSummary[], session: StudySessionResponse | null) => {
  if (cards.length > 0) return true;
  if ((session?.overview.dueCount ?? 0) > 0) return true;
  return failedQueueCount(session?.overview) > 0;
};

const isReviewQueueExhausted = ({
  cards,
  focusMode,
  practiceMode,
  session,
  sessionKind,
  sessionReviewRecords,
}: Pick<
  UseStudyReviewSessionDerivedStateOptions,
  'focusMode' | 'session' | 'sessionKind' | 'sessionReviewRecords'
> & {
  cards: StudyCardSummary[];
  practiceMode: boolean;
}) => {
  if (!focusMode) return false;
  if (sessionKind !== 'reviews') return false;
  if (sessionReviewRecords.length === 0) return false;
  if (practiceMode) return false;
  return !hasReviewQueueWork(cards, session) && sessionFailureIds(sessionReviewRecords).size === 0;
};

const getCurrentCard = (
  cards: StudyCardSummary[],
  practiceCards: StudyCardSummary[] | null,
  currentIndex: number
) => {
  if (practiceCards) return practiceCards[0] ?? null;
  return cards[currentIndex] ?? null;
};

const isReviewSessionComplete = (
  practiceMode: boolean,
  reviewQueueExhausted: boolean,
  sessionWasEnded: boolean
) => {
  if (practiceMode) return false;
  return reviewQueueExhausted || sessionWasEnded;
};

const usePracticePresentationState = ({
  currentIndex,
  practiceCards,
  session,
}: Pick<
  UseStudyReviewSessionDerivedStateOptions,
  'currentIndex' | 'practiceCards' | 'session'
>) => {
  const cards = useMemo(() => session?.cards ?? [], [session?.cards]);
  const practiceMode = practiceCards !== null;
  const practiceComplete = practiceMode && practiceCards.length === 0;
  const presentedCards = practiceCards ?? cards;

  return {
    cards,
    currentCard: getCurrentCard(cards, practiceCards, currentIndex),
    practiceComplete,
    practiceMode,
    presentedCards,
  };
};

const useStudySessionProgress = (
  options: UseStudyReviewSessionDerivedStateOptions,
  sessionCounts: StudySessionCounts
) => {
  const {
    answeredCardIds,
    practiceCards,
    practiceInitialCount,
    session,
    sessionCardCount,
    sessionKind,
    sessionReviewRecords,
  } = options;
  return useMemo(
    () =>
      calculateStudySessionProgress(
        {
          answeredCardIds,
          practiceCards,
          practiceInitialCount,
          session,
          sessionCardCount,
          sessionKind,
          sessionReviewRecords,
        },
        sessionCounts
      ),
    [
      answeredCardIds,
      practiceCards,
      practiceInitialCount,
      session,
      sessionCardCount,
      sessionKind,
      sessionReviewRecords,
      sessionCounts,
    ]
  );
};

const useStudyReviewSessionDerivedState = (options: UseStudyReviewSessionDerivedStateOptions) => {
  const practice = usePracticePresentationState(options);
  const { cards, practiceMode } = practice;
  const sessionWrapUp = useMemo(
    () => buildStudySessionWrapUp(options.sessionReviewRecords),
    [options.sessionReviewRecords]
  );
  const reviewQueueExhausted = isReviewQueueExhausted({
    cards,
    focusMode: options.focusMode,
    practiceMode,
    session: options.session,
    sessionKind: options.sessionKind,
    sessionReviewRecords: options.sessionReviewRecords,
  });
  const reviewSessionComplete = isReviewSessionComplete(
    practiceMode,
    reviewQueueExhausted,
    options.sessionWasEnded
  );
  const sessionCounts = useMemo(() => {
    if (options.practiceCards)
      return batchQueueCounts(options.practiceCards, options.retriedBatchIds);
    if (options.sessionKind === 'lessons') return batchQueueCounts(cards, options.retriedBatchIds);
    return deriveStudySessionCounts(
      cards,
      options.answeredCardIds,
      failedQueueCount(options.session?.overview),
      { dueCount: options.session?.overview.dueCount ?? 0, records: options.sessionReviewRecords }
    );
  }, [
    cards,
    options.answeredCardIds,
    options.practiceCards,
    options.retriedBatchIds,
    options.sessionKind,
    options.session?.overview,
    options.sessionReviewRecords,
  ]);
  const sessionProgress = useStudySessionProgress(options, sessionCounts);
  const updateCardErrorMessage = useMemo(
    () => getMutationErrorMessage(options.regenerateAudioError, options.updateCardError),
    [options.regenerateAudioError, options.updateCardError]
  );

  return {
    ...practice,
    reviewQueueExhausted,
    reviewSessionComplete,
    sessionCounts,
    sessionProgress,
    sessionWrapUp,
    updateCardErrorMessage,
  };
};

export default useStudyReviewSessionDerivedState;
