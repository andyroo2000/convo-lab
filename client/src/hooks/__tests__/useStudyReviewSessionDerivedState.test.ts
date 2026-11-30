import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import useStudyReviewSessionDerivedState, {
  calculateStudySessionProgress,
  deriveStudySessionCounts,
} from '../useStudyReviewSessionDerivedState';

const makeCard = (
  id: string,
  queueState: 'new' | 'learning' | 'review',
  failedAt: string | null = null
) =>
  ({
    id,
    state: { failedAt, queueState },
  }) as StudyCardSummary;

describe('deriveStudySessionCounts', () => {
  it('counts prior failures as green alongside unanswered reviews', () => {
    const cards = [
      makeCard('new', 'new'),
      makeCard('review', 'review'),
      makeCard('answered', 'learning'),
      makeCard('failed', 'review', '2026-09-02T12:00:00Z'),
    ];

    expect(deriveStudySessionCounts(cards, ['answered'], 0)).toEqual({
      failedDue: 0,
      newRemaining: 1,
      reviewRemaining: 2,
    });
  });

  it('includes due retries and ordinary reviews beyond the loaded batch', () => {
    const cards = [
      makeCard('due', 'review'),
      makeCard('retry', 'learning', '2026-09-02T12:00:00Z'),
    ];
    expect(deriveStudySessionCounts(cards, ['retry'], 6, { dueCount: 470 })).toEqual({
      failedDue: 0,
      newRemaining: 0,
      reviewRemaining: 476,
    });
    expect(deriveStudySessionCounts([cards[0]], [], 0, { dueCount: 0 }).reviewRemaining).toBe(1);
  });

  it('puts prior-session failures in the green count', () => {
    const cards = [makeCard('failed', 'review', '2026-09-02T12:00:00Z')];

    expect(deriveStudySessionCounts(cards, [], 3).reviewRemaining).toBe(3);
  });
});

describe('session failure scope', () => {
  const card = makeCard('retry', 'learning', '2026-09-02T12:00:00Z');
  const record = {
    id: 'r',
    cardBefore: card,
    cardAfter: card,
    grade: 'again' as const,
    durationMs: 1,
  };
  it('keeps a current-session retry red while waiting and when it becomes due', () => {
    expect(deriveStudySessionCounts([], [], 0, { records: [record] })).toEqual({
      failedDue: 1,
      newRemaining: 0,
      reviewRemaining: 0,
    });
    expect(deriveStudySessionCounts([card], [card.id], 1, { records: [record] })).toEqual({
      failedDue: 1,
      newRemaining: 0,
      reviewRemaining: 0,
    });
  });
  it('clears red after passing or restarting and omits future historical failures', () => {
    expect(
      deriveStudySessionCounts([], [], 0, { records: [record, { ...record, grade: 'good' }] })
        .failedDue
    ).toBe(0);
    expect(deriveStudySessionCounts([card], [], 1)).toEqual({
      failedDue: 0,
      newRemaining: 0,
      reviewRemaining: 1,
    });
    expect(deriveStudySessionCounts([], [], 0)).toEqual({
      failedDue: 0,
      newRemaining: 0,
      reviewRemaining: 0,
    });
  });
});

describe('calculateStudySessionProgress', () => {
  const session = {
    cards: [makeCard('again', 'learning')],
    overview: { dueCount: 10, failedDueCount: 2 },
  } as Parameters<typeof calculateStudySessionProgress>[0]['session'];
  const counts = { failedDue: 2, reviewRemaining: 10, newRemaining: 0 };
  const options = {
    sessionReviewRecords: [],
    session,
    answeredCardIds: ['done', 'done', 'again'],
    practiceCards: null,
    sessionCardCount: 1,
    sessionKind: 'reviews' as const,
    practiceInitialCount: 0,
  };
  it('includes due cards beyond the loaded batch and counts each finished card once', () => {
    expect(calculateStudySessionProgress(options, counts)).toEqual({ completed: 1, total: 13 });
  });
  it('keeps a delayed retry outstanding until a later passing grade', () => {
    const failed = makeCard('again', 'learning', '2026-09-02T12:00:00Z');
    const record = {
      id: 'attempt1',
      cardBefore: failed,
      cardAfter: failed,
      grade: 'again' as const,
      durationMs: 200,
    };
    const waiting = {
      ...options,
      session: { ...options.session!, cards: [] },
      sessionReviewRecords: [record],
    };
    expect(
      calculateStudySessionProgress(waiting, { failedDue: 1, reviewRemaining: 0, newRemaining: 0 })
    ).toEqual({ completed: 1, total: 2 });
    const passed = {
      ...waiting,
      sessionReviewRecords: [record, { ...record, id: 'attempt2', grade: 'good' as const }],
    };
    expect(
      calculateStudySessionProgress(passed, { failedDue: 0, reviewRemaining: 0, newRemaining: 0 })
    ).toEqual({ completed: 2, total: 2 });
  });
  it('uses the current lesson or practice queue size for those modes', () => {
    expect(
      calculateStudySessionProgress(
        { ...options, sessionKind: 'lessons', sessionCardCount: 4 },
        counts
      )
    ).toEqual({ completed: 3, total: 4 });
    expect(
      calculateStudySessionProgress(
        { ...options, practiceInitialCount: 2, practiceCards: [] },
        counts
      )
    ).toEqual({ completed: 2, total: 2 });
  });
  it('starts at zero while there is no session', () => {
    expect(
      calculateStudySessionProgress(
        { ...options, session: null, answeredCardIds: [] },
        { failedDue: 0, reviewRemaining: 0, newRemaining: 0 }
      )
    ).toEqual({ completed: 0, total: 0 });
  });
});

it('finishes the progress bar when only historical future failures remain', () => {
  const card = makeCard('done', 'review');
  const { result } = renderHook(() =>
    useStudyReviewSessionDerivedState({
      answeredCardIds: ['done'],
      currentIndex: 0,
      focusMode: true,
      practiceCards: null,
      practiceInitialCount: 0,
      retriedBatchIds: new Set(),
      regenerateAudioError: null,
      updateCardError: null,
      session: {
        cards: [],
        overview: {
          dueCount: 0,
          failedDueCount: 0,
          failedCount: 17,
          newCount: 0,
          learningCount: 0,
          reviewCount: 0,
          suspendedCount: 0,
          totalCards: 18,
        },
      } as Parameters<typeof calculateStudySessionProgress>[0]['session'],
      sessionCardCount: 1,
      sessionKind: 'reviews',
      sessionWasEnded: false,
      sessionReviewRecords: [
        { id: 'r', cardBefore: card, cardAfter: card, grade: 'good', durationMs: 1 },
      ],
    })
  );
  expect(result.current.sessionCounts).toEqual({
    failedDue: 0,
    reviewRemaining: 0,
    newRemaining: 0,
  });
  expect(result.current.sessionProgress).toEqual({ completed: 1, total: 1 });
  expect(result.current.reviewQueueExhausted).toBe(true);
});
