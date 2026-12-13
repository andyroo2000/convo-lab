import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  setUpStudyReviewSession,
  baseOverview,
  baseCardOne,
  baseCardTwo,
  createWrapper,
  createDeferred,
  startStudySessionMock,
  startStudyLessonMock,
  prepareStudyAnswerAudioMock,
  reviewMutateAsyncMock,
  undoStudyReviewMock,
} from './studyReviewSessionTestHarness';
import useStudyReviewSession from '../useStudyReviewSession';
import { getStudyBrowserNoteDetail } from '../../lib/studyBrowseApi';
import type { ClozePilotResponse } from '../../lib/clozePilotApi';

vi.mock('../../lib/studyBrowseApi', () => ({ getStudyBrowserNoteDetail: vi.fn() }));
const rotating = {
  ...baseCardOne,
  clozeTargetId: 'target-1',
  requiredReviewCapability: 'rotating_cloze_online_v1',
};
const completed = (status: 'graded' | 'practice' = 'graded'): ClozePilotResponse => ({
  target: { id: 'target-1', sense: 'company', timeZone: 'UTC', cards: [] },
  attempt: { id: 'attempt-1', contextId: 'context-1', status, card: rotating },
});
const nextSession = { overview: { ...baseOverview, dueCount: 1 }, cards: [baseCardTwo] };
const start = async () => {
  const view = renderHook(useStudyReviewSession, { wrapper: createWrapper() });
  await act(async () => {
    await view.result.current.enterFocusMode();
  });
  startStudySessionMock.mockResolvedValue(nextSession);
  return view;
};
beforeEach(() => {
  setUpStudyReviewSession();
  vi.mocked(getStudyBrowserNoteDetail).mockReset();
  startStudySessionMock.mockResolvedValue({
    overview: baseOverview,
    cards: [rotating, baseCardTwo],
  });
  vi.mocked(getStudyBrowserNoteDetail).mockResolvedValue({
    noteId: 'note-1',
    displayText: 'company',
    noteTypeName: null,
    sourceKind: 'manual',
    updatedAt: rotating.updatedAt,
    rawFields: [],
    canonicalFields: [],
    cards: [rotating],
    cardStats: [],
    selectedCardId: rotating.id,
  });
});
describe('rotating reviews in the shared session', () => {
  it('moves a missed rotating card behind the remaining lesson cards without adding due reviews', async () => {
    startStudyLessonMock.mockResolvedValue({
      overview: baseOverview,
      cards: [rotating, baseCardTwo],
    });
    const { result } = renderHook(useStudyReviewSession, { wrapper: createWrapper() });
    await act(async () => {
      await result.current.enterFocusMode('lessons', { pileId: 'quartet' });
    });
    act(() => result.current.beginLessonQuiz());
    startStudySessionMock.mockResolvedValue({ ...nextSession, cards: [] });
    await act(async () => {
      await result.current.completeRotatingReview(completed(), 'again');
    });
    expect(result.current.cards.map((card) => card.id)).toEqual([baseCardTwo.id, rotating.id]);
    expect(result.current.sessionCounts).toMatchObject({ failedDue: 1, reviewRemaining: 1 });
    expect(result.current.sessionProgress).toEqual({ completed: 0, total: 2 });
    expect(result.current.lessonPhase).toBe('quiz');
    expect(result.current.lessonScope).toEqual({ pileId: 'quartet', cohortId: undefined });
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(1);
  });

  it('finishes the lesson batch after its last rotating family without adding review cards', async () => {
    startStudyLessonMock.mockResolvedValue({ overview: baseOverview, cards: [rotating] });
    const { result } = renderHook(useStudyReviewSession, { wrapper: createWrapper() });
    await act(async () => {
      await result.current.enterFocusMode('lessons');
    });
    act(() => result.current.beginLessonQuiz());
    startStudySessionMock.mockResolvedValue(nextSession);
    await act(async () => {
      await result.current.completeRotatingReview(completed(), 'good');
    });
    expect(result.current.cards).toEqual([]);
    expect(result.current.lessonPhase).toBe('complete');
  });

  it('uses the canonical queue and records an undoable grade once', async () => {
    const { result } = await start();
    const complete = result.current.completeRotatingReview;
    await act(async () => {
      await complete(completed(), 'good');
    });
    expect(result.current.currentCard?.id).toBe(baseCardTwo.id);
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(1);
    await act(async () => {
      await complete(completed(), 'good');
    });
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(1);
    expect(reviewMutateAsyncMock).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.handleUndo();
    });
    expect(undoStudyReviewMock).toHaveBeenCalledWith('attempt-1');
    expect(result.current.currentCard?.clozeTargetId).toBe('target-1');
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(0);
  });
  it('does not prepare anchor audio or accept ordinary keyboard grades', async () => {
    const { result } = await start();
    expect(prepareStudyAnswerAudioMock).not.toHaveBeenCalledWith(rotating.id);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
    });
    expect(result.current.revealed).toBe(false);
    expect(reviewMutateAsyncMock).not.toHaveBeenCalled();
  });
  it('leaves completion retryable when canonical refresh fails', async () => {
    const { result } = await start();
    startStudySessionMock.mockRejectedValueOnce(new Error('Offline'));
    await act(async () => {
      await expect(result.current.completeRotatingReview(completed(), 'good')).rejects.toThrow(
        'Offline'
      );
    });
    expect(result.current.currentCard?.id).toBe(rotating.id);
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(0);
    await act(async () => {
      await result.current.completeRotatingReview(completed(), 'good');
    });
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(1);
  });
  it('does not count practice or immediately redisplay its family', async () => {
    const { result } = await start();
    startStudySessionMock.mockResolvedValue({ ...nextSession, cards: [rotating, baseCardTwo] });
    await act(async () => {
      await result.current.completeRotatingReview(completed('practice'), 'good');
    });
    expect(result.current.cards.map((card) => card.id)).toEqual([baseCardTwo.id]);
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(0);
    expect(getStudyBrowserNoteDetail).not.toHaveBeenCalled();
  });
  it('ignores refresh responses after leaving the session', async () => {
    const { result } = await start();
    const deferred = createDeferred<typeof nextSession>();
    startStudySessionMock.mockReturnValueOnce(deferred.promise);
    let pending: Promise<void>;
    act(() => {
      pending = result.current.completeRotatingReview(completed(), 'good');
    });
    act(() => result.current.exitFocusMode());
    await act(async () => {
      deferred.resolve(nextSession);
      await pending;
    });
    expect(result.current.focusMode).toBe(false);
    expect(result.current.sessionWrapUp.reviewsCompleted).toBe(0);
  });
});
