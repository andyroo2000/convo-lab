import { useRef } from 'react';
import { ulid } from 'ulid';
import type { StudySessionGrade } from '../components/study/studySessionWrapUpModel';
import type { ClozeReviewOptions } from './useClozePilot';
import type { ClozePilotResponse } from '../lib/clozePilotApi';
import type { StudyReviewSessionCore } from './useStudyReviewSessionCore';
import type { StudyReviewSessionInteractions } from './useStudyReviewSessionInteractions';
import { startStudySession } from './useStudy';
import { getStudyBrowserNoteDetail } from '../lib/studyBrowseApi';

type CompletionAction = Parameters<NonNullable<ClozeReviewOptions['onComplete']>>[1];
const isGrade = (action: CompletionAction): action is StudySessionGrade =>
  ['again', 'hard', 'good', 'easy'].includes(action);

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
  if (attempt.status !== 'graded' || !isGrade(input.action)) return false;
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
  const shouldLoad = response.attempt?.status === 'graded' && card.noteId;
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
  }
) => {
  const { session, response } = input;
  const card = core.currentCard!;
  core.syncOverview(session.overview);
  const lessons = core.state.sessionKind === 'lessons';
  const queue = lessons ? core.cards : session.cards;
  const remaining = queue.filter((item) => item.clozeTargetId !== card.clozeTargetId);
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
  return async (response: ClozePilotResponse, action: CompletionAction) => {
    const card = core.currentCard;
    if (!card) return;
    const epoch = core.state.sessionEpochRef.current;
    const key = `${epoch}:${response.attempt?.id ?? ulid()}:${action}`;
    if (completed.current.has(key)) return;
    const snapshot = interactions.captureUndoSnapshot();
    const durationMs = Math.max(0, Date.now() - core.state.cardStartedAtRef.current);
    const { session, cardAfter } = await loadCompletion(core, response);
    if (core.state.sessionEpochRef.current !== epoch || core.currentCardRef.current?.id !== card.id)
      return;
    if (recordGrade(core, response, { action, durationMs, cardAfter })) {
      interactions.pushUndo({ kind: 'grade', snapshot, reviewLogId: response.attempt!.id });
    }
    completed.current.add(key);
    interactions.stopAllAudio();
    applyCompletionQueue(core, { session, response });
  };
}
