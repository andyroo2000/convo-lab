import { useRef } from 'react';
import { ulid } from 'ulid';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { isClozeGrade, type ClozeReviewOptions } from './useClozePilot';
import type { ClozePilotResponse } from '../lib/clozePilotApi';
import type { StudyReviewSessionCore } from './useStudyReviewSessionCore';
import type { StudyReviewSessionInteractions } from './useStudyReviewSessionInteractions';
import { startStudySession } from './useStudy';
import { getStudyBrowserNoteDetail } from '../lib/studyBrowseApi';

type CompletionAction = Parameters<NonNullable<ClozeReviewOptions['onComplete']>>[1];
export type RotatingCard = StudyCardSummary & Pick<ClozeReviewOptions, 'lessonRetry'>;

const recordGrade = (
  core: StudyReviewSessionCore,
  response: ClozePilotResponse,
  input: {
    action: CompletionAction;
    durationMs: number;
    cardAfter: Awaited<ReturnType<typeof getStudyBrowserNoteDetail>>['cards'][number] | null;
  }
) => {
  const { attempt } = response;
  const card = core.currentCard;
  if (!attempt || !card) return false;
  if (attempt.status !== 'graded' || !isClozeGrade(input.action)) return false;
  const record = {
    id: attempt.id,
    cardBefore: card,
    cardAfter: input.cardAfter,
    grade: input.action,
    durationMs: input.durationMs,
  };
  core.state.setSessionReviewRecords((records) =>
    records.some((item) => item.id === record.id) ? records : [...records, record]
  );
  core.state.answeredCardIdsRef.current.add(card.id);
  core.state.setAnsweredCardIds((ids) => (ids.includes(card.id) ? ids : [...ids, card.id]));
  return true;
};

const loadCompletion = async (core: StudyReviewSessionCore, response: ClozePilotResponse) => {
  const card = core.currentCard!;
  const status = response.attempt?.status;
  const lesson = core.state.sessionKind === 'lessons' ? core.state.session : null;
  if (lesson && status === 'practice') return { session: lesson, cardAfter: null };
  const shouldLoad = status === 'graded' && card.noteId;
  const [session, detail] = await Promise.all([
    startStudySession(),
    shouldLoad ? getStudyBrowserNoteDetail(card.noteId!) : Promise.resolve(null),
  ]);
  return { session, cardAfter: detail?.cards.find((item) => item.id === card.id) ?? null };
};

const finishQueuePhase = (
  core: StudyReviewSessionCore,
  empty: boolean,
  response: ClozePilotResponse
) => {
  const { autoRefreshEmptySessionRef } = core.state;
  if (core.state.sessionKind === 'lessons') {
    autoRefreshEmptySessionRef.current = false;
    if (empty) core.state.setLessonPhase('complete');
    return;
  }
  autoRefreshEmptySessionRef.current = empty && response.attempt?.status === 'graded';
};

const applyCompletionQueue = (
  core: StudyReviewSessionCore,
  input: {
    session: Awaited<ReturnType<typeof startStudySession>>;
    response: ClozePilotResponse;
    action: CompletionAction;
  }
) => {
  const { session, response } = input;
  const card = core.currentCard!;
  core.syncOverview(session.overview);
  const lessons = core.state.sessionKind === 'lessons';
  const queue = lessons ? core.cards : session.cards;
  const remaining = queue.filter((item) => item.clozeTargetId !== card.clozeTargetId);
  const miss = input.action === 'again' ? response.attempt : null;
  if (lessons && miss) {
    // The initial attempt has closed. Each retry gets one practice identity,
    // reused on network failures, without advancing the scheduled rotation.
    const lessonRetry = { activityId: ulid().toLowerCase(), contextId: miss.contextId };
    const retryCard: RotatingCard = { ...card, lessonRetry };
    remaining.push(retryCard);
    core.state.setRetriedBatchIds((ids) => new Set(ids).add(card.id));
  }
  core.state.setSession({ ...session, cards: remaining });
  core.state.setCurrentIndex(0);
  core.state.setRevealed(false);
  finishQueuePhase(core, remaining.length === 0, response);
  if (core.practiceMode) {
    core.state.setPracticeCards((cards) => cards?.filter((item) => item.id !== card.id) ?? null);
  }
};

export default function useStudyRotatingReview(
  core: StudyReviewSessionCore,
  interactions: StudyReviewSessionInteractions
) {
  const completed = useRef(new Set<string>());
  return async (response: ClozePilotResponse, action: CompletionAction, actedAt = Date.now()) => {
    const card = core.currentCard;
    if (!card) return;
    const epoch = core.state.sessionEpochRef.current;
    const key = `${epoch}:${response.attempt?.id ?? ulid()}:${action}`;
    if (completed.current.has(key)) return;
    const snapshot = interactions.captureUndoSnapshot();
    const durationMs = Math.max(0, actedAt - core.state.cardStartedAtRef.current);
    const { session, cardAfter } = await loadCompletion(core, response);
    if (core.state.sessionEpochRef.current !== epoch || core.currentCardRef.current?.id !== card.id)
      return;
    if (recordGrade(core, response, { action, durationMs, cardAfter })) {
      interactions.pushUndo({ kind: 'grade', snapshot, reviewLogId: response.attempt!.id });
    }
    completed.current.add(key);
    interactions.stopAllAudio();
    applyCompletionQueue(core, { session, response, action });
  };
}
