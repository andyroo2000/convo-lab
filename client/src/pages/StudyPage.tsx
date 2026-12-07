import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { needsFrozenStudyAttempt } from '../lib/rotatingStudyCard';
import StudyRotatingCard from '../components/study/StudyRotatingCard';

import ConfirmModal from '../components/common/ConfirmModal';
import StudyCapabilitiesError from '../components/study/StudyCapabilitiesError';
import StudyFocusSessionStatus, {
  StudyPracticeBanner,
} from '../components/study/StudyFocusSessionStatus';
import MasteryReviewAnimation from '../components/study/MasteryReviewAnimation';
import { masteryReviewAnnouncementKind } from '../components/study/studyMastery';
import StudyOverviewDashboard from '../components/study/StudyOverviewDashboard';
import { StudyReplayHost, StudyReplayMount } from '../components/study/studyReplayContext';
import StudySessionReplay from '../components/study/StudySessionReplay';
import StudyReviewActions from '../components/study/StudyReviewActions';
import StudyReviewCardSurface from '../components/study/StudyReviewCardSurface';
import StudyReviewHeader from '../components/study/StudyReviewHeader';

import { StudyLessonPhase } from '../components/study/StudyLessonViews';
import { useFeatureFlags } from '../hooks/useFeatureFlags';
import { useStudyOverview } from '../hooks/useStudy';
import useStudyBackgroundTask from '../hooks/useStudyBackgroundTask';
import useStudyReviewSession from '../hooks/useStudyReviewSession';
import { useStudyActivityActions } from '../contexts/StudyActivityContext';
import openStudyCardEditor from '../hooks/studyEditorMutationState';
import { useAutomaticStudyActivity } from '../hooks/useStudyActivity';
import { useStudyCapabilities } from '../hooks/useStudyCapabilities';

const shouldStartLessonCohort = (
  enabled: boolean,
  lessonCohortId: string | null,
  startedLessonCohortId: string | null
): lessonCohortId is string => {
  if (!enabled) return false;
  if (!lessonCohortId) return false;
  return startedLessonCohortId !== lessonCohortId;
};

const isLessonPreviewActive = (focusMode: boolean, sessionKind: string, lessonPhase: string) => {
  if (!focusMode) return false;
  if (sessionKind !== 'lessons') return false;
  return lessonPhase === 'preview';
};

type StudyReviewSession = ReturnType<typeof useStudyReviewSession>;
type BackgroundTaskRunner = ReturnType<typeof useStudyBackgroundTask>;
type Navigate = ReturnType<typeof useNavigate>;
type SearchParamsSetter = ReturnType<typeof useSearchParams>[1];

const useLessonPreview = ({
  enabled,
  lessonCohortId,
  reviewSession,
  runBackgroundTask,
  searchParams,
  setSearchParams,
}: {
  enabled: boolean;
  lessonCohortId: string | null;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
  searchParams: URLSearchParams;
  setSearchParams: SearchParamsSetter;
}) => {
  const [index, setIndex] = useState(0);
  const startedLessonCohortRef = useRef<string | null>(null);

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(reviewSession.cards.length - 1, 0)));
  }, [reviewSession.cards.length]);

  useEffect(() => {
    if (!shouldStartLessonCohort(enabled, lessonCohortId, startedLessonCohortRef.current)) return;

    startedLessonCohortRef.current = lessonCohortId;
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete('lessonCohortId');
    setSearchParams(nextSearchParams, { replace: true });
    setIndex(0);
    runBackgroundTask(() => reviewSession.enterFocusMode('lessons', { lessonCohortId }), {
      label: 'Study lesson follow-up start',
    });
  }, [enabled, lessonCohortId, reviewSession, runBackgroundTask, searchParams, setSearchParams]);

  useEffect(() => {
    if (
      !isLessonPreviewActive(
        reviewSession.focusMode,
        reviewSession.sessionKind,
        reviewSession.lessonPhase
      )
    ) {
      return undefined;
    }

    const handlePreviewKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setIndex((current) => Math.min(reviewSession.cards.length - 1, current + 1));
      }
    };

    window.addEventListener('keydown', handlePreviewKeyDown);
    return () => window.removeEventListener('keydown', handlePreviewKeyDown);
  }, [
    reviewSession.cards.length,
    reviewSession.focusMode,
    reviewSession.lessonPhase,
    reviewSession.sessionKind,
  ]);

  return {
    card: reviewSession.cards[index] ?? null,
    index,
    isFirst: index === 0,
    isLast: reviewSession.cards.length > 0 && index === reviewSession.cards.length - 1,
    setIndex,
  };
};

const StudyDisabled = () => {
  const { t } = useTranslation('study');
  return (
    <section className="card retro-paper-panel max-w-3xl">
      <h1 className="mb-4 text-3xl font-bold text-navy">{t('title')}</h1>
      <p className="text-gray-600">{t('disabled')}</p>
    </section>
  );
};

const StudyReviewActionButtons = ({
  navigate,
  reviewSession,
  runBackgroundTask,
}: {
  navigate: Navigate;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
}) => {
  if (!reviewSession.currentCard) return null;
  return (
    <StudyReviewActions
      card={reviewSession.currentCard}
      disabled={reviewSession.cardActionMutation.isPending || reviewSession.reviewBusy}
      onEdit={() => {
        reviewSession.regenerateImageMutation.reset();
        openStudyCardEditor({
          resetAudioMutation: reviewSession.regenerateAudioMutation.reset,
          resetUpdateMutation: reviewSession.updateCardMutation.reset,
          setEditing: reviewSession.setEditing,
        });
      }}
      onBury={reviewSession.handleBuryForSession}
      onToggleSuspend={() => {
        runBackgroundTask(
          () =>
            reviewSession.handleCardAction(
              reviewSession.currentCard?.state.queueState === 'suspended' ? 'unsuspend' : 'suspend'
            ),
          { label: 'Study card action' }
        );
      }}
      onForget={() => {
        runBackgroundTask(() => reviewSession.handleCardAction('forget'), {
          label: 'Study card action',
        });
      }}
      onToggleSetDue={() => reviewSession.setShowSetDueControls((current) => !current)}
      onOpenBrowse={() => {
        const params = new URLSearchParams({
          noteId: reviewSession.currentCard?.noteId ?? '',
          cardId: reviewSession.currentCard?.id ?? '',
        });
        reviewSession.endReviewSession();
        navigate(`/app/study/browse?${params.toString()}`);
      }}
    />
  );
};

const hideFocusHeader = (reviewSession: StudyReviewSession) => {
  if (reviewSession.masteryAnimation) return false;
  if (reviewSession.reviewSessionComplete) return true;
  return reviewSession.practiceComplete;
};

const showReviewActions = (reviewSession: StudyReviewSession) => {
  if (needsFrozenStudyAttempt(reviewSession.currentCard)) return false;
  if (reviewSession.masteryAnimation) return true;
  if (!reviewSession.revealed) return false;
  if (reviewSession.editing) return false;
  return !reviewSession.practiceMode;
};

const isQuizSurfaceVisible = (reviewSession: StudyReviewSession) => {
  if (reviewSession.lessonPhase === 'quiz') return true;
  return reviewSession.masteryAnimation !== null;
};

const StudyFocusHeader = ({
  navigate,
  reviewSession,
  runBackgroundTask,
}: {
  navigate: Navigate;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
}) => {
  const { t } = useTranslation('study');
  if (hideFocusHeader(reviewSession)) return null;
  return (
    <StudyReviewHeader
      progress={reviewSession.sessionProgress}
      counts={reviewSession.sessionCounts}
      actions={
        <div className="flex items-center">
          {showReviewActions(reviewSession) ? (
            <StudyReviewActionButtons
              navigate={navigate}
              reviewSession={reviewSession}
              runBackgroundTask={runBackgroundTask}
            />
          ) : null}
          {reviewSession.currentCard &&
            !needsFrozenStudyAttempt(reviewSession.currentCard) &&
            isQuizSurfaceVisible(reviewSession) &&
            !reviewSession.editing &&
            !reviewSession.masteryAnimation && <StudySessionReplay />}
        </div>
      }
      exitDisabled={Boolean(reviewSession.selectedGrade)}
      onExit={reviewSession.endReviewSession}
      exitLabel={reviewSession.practiceMode ? t('practice.back') : undefined}
    />
  );
};

const StudyMasteryFeedback = ({ reviewSession }: { reviewSession: StudyReviewSession }) => {
  const { t } = useTranslation('study');
  const { masteryAnimation } = reviewSession;
  if (!masteryAnimation) return null;
  return (
    <MasteryReviewAnimation
      key={masteryAnimation.id}
      fromLevel={masteryAnimation.fromLevel}
      toLevel={masteryAnimation.toLevel}
      announcement={t(
        `masteryAnimation.${masteryReviewAnnouncementKind(
          masteryAnimation.fromLevel,
          masteryAnimation.toLevel,
          masteryAnimation.grade !== 'again'
        )}`,
        { item: masteryAnimation.label, level: masteryAnimation.toLevel }
      )}
      onFinished={() => {
        reviewSession.setMasteryAnimation((current) =>
          current?.id === masteryAnimation.id ? null : current
        );
      }}
    />
  );
};

const StudyLessonContent = ({
  lessonPreview,
  reviewSession,
  runBackgroundTask,
}: {
  lessonPreview: ReturnType<typeof useLessonPreview>;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
}) => {
  const { t } = useTranslation('study');
  return (
    <StudyLessonPhase
      active
      complete={{
        anotherBatchLabel: t('lesson.anotherBatch'),
        description: t('lesson.completeDescription'),
        finishLabel: t('lesson.finish'),
        onAnotherBatch: () => {
          lessonPreview.setIndex(0);
          runBackgroundTask(() => reviewSession.loadNextLessonBatch(), {
            label: 'Next lesson batch',
          });
        },
        onFinish: reviewSession.exitFocusMode,
        title: t('lesson.completeTitle'),
      }}
      lessonPhase={reviewSession.lessonPhase}
      masteryAnimationActive={Boolean(reviewSession.masteryAnimation)}
      preview={{
        card: lessonPreview.card,
        lessonScope: reviewSession.lessonScope,
        cardPosition: t('lesson.cardPosition', {
          current: lessonPreview.index + 1,
          total: reviewSession.cards.length,
        }),
        description: t('lesson.previewDescription'),
        emptyMessage: t('lesson.noneAvailable'),
        isFirst: lessonPreview.isFirst,
        isLast: lessonPreview.isLast,
        nextLabel: t('lesson.next'),
        onNext: () =>
          lessonPreview.setIndex((current) =>
            Math.min(reviewSession.cards.length - 1, current + 1)
          ),
        onPrevious: () => lessonPreview.setIndex((current) => Math.max(0, current - 1)),
        onStartQuiz: reviewSession.beginLessonQuiz,
        previousLabel: t('lesson.previous'),
        startQuizLabel: t('lesson.startQuiz'),
        title: t('lesson.previewTitle'),
      }}
      sessionKind={reviewSession.sessionKind}
      sessionLoading={reviewSession.sessionLoading}
    />
  );
};

const StudyFocusedCard = ({
  cardAuthoringCapabilities,
  displayedCard,
  displayedCardIsRevealed,
  onDelete,
  reviewSession,
  runBackgroundTask,
  showGradeTray,
  showQuizSurface,
}: {
  cardAuthoringCapabilities: React.ComponentProps<
    typeof StudyReviewCardSurface
  >['cardAuthoringCapabilities'];
  displayedCard: StudyReviewSession['currentCard'];
  displayedCardIsRevealed: boolean;
  onDelete: () => void;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
  showGradeTray: boolean;
  showQuizSurface: boolean;
}) => {
  if (!displayedCard) return null;
  if (needsFrozenStudyAttempt(displayedCard)) {
    return (
      <StudyRotatingCard
        key={`${displayedCard.id}:${reviewSession.practiceMode}`}
        card={displayedCard}
        visible={showQuizSurface && !hideFocusHeader(reviewSession)}
        practiceMode={reviewSession.practiceMode}
        lessonPhase={reviewSession.rotatingLessonPhase}
        lessonScope={reviewSession.lessonScope}
        onComplete={reviewSession.completeRotatingReview}
      />
    );
  }
  return (
    <StudyReviewCardSurface
      answerAudioRef={reviewSession.answerAudioRef}
      card={displayedCard}
      cardAuthoringCapabilities={cardAuthoringCapabilities}
      deletePending={reviewSession.deleteCardMutation.isPending}
      editing={reviewSession.editing}
      masteryAnimationActive={Boolean(reviewSession.masteryAnimation)}
      onDelete={onDelete}
      masteryFeedback={<StudyMasteryFeedback reviewSession={reviewSession} />}
      selectedGrade={reviewSession.masteryAnimation?.grade ?? reviewSession.selectedGrade}
      onGrade={reviewSession.handleGrade}
      onRegenerateAudio={reviewSession.regenerateCurrentCardAudio}
      onRegenerateImage={reviewSession.regenerateCurrentCardImage}
      onReveal={reviewSession.revealCurrentCard}
      onSave={reviewSession.saveCurrentCard}
      onStopEditing={() => reviewSession.setEditing(false)}
      promptAudioRef={reviewSession.promptAudioRef}
      regenerateAudioPending={reviewSession.regenerateAudioMutation.isPending}
      regenerateImagePending={reviewSession.regenerateImageMutation.isPending}
      revealed={displayedCardIsRevealed}
      reviewBusy={reviewSession.reviewBusy}
      runBackgroundTask={runBackgroundTask}
      sessionLoading={reviewSession.sessionLoading}
      showGradeTray={showGradeTray}
      undoPending={reviewSession.undoPending}
      updateError={
        reviewSession.regenerateImageMutation.error instanceof Error
          ? reviewSession.regenerateImageMutation.error.message
          : reviewSession.updateCardErrorMessage
      }
      updatePending={reviewSession.updateCardMutation.isPending}
      visible={showQuizSurface && !hideFocusHeader(reviewSession)}
    />
  );
};

const StudyDeleteConfirm = ({
  isOpen,
  onClose,
  reviewSession,
  runBackgroundTask,
}: {
  isOpen: boolean;
  onClose: () => void;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
}) => {
  const { t } = useTranslation('study');
  return (
    <ConfirmModal
      isOpen={isOpen}
      title={t('editor.delete')}
      message={t('editor.confirmDelete')}
      confirmLabel={t('editor.delete')}
      onCancel={onClose}
      onConfirm={() => {
        runBackgroundTask(
          async () => {
            try {
              await reviewSession.deleteCurrentCard();
            } finally {
              onClose();
            }
          },
          { label: 'Study card delete' }
        );
      }}
      isLoading={reviewSession.deleteCardMutation.isPending}
    />
  );
};

const isGradeTrayVisible = (reviewSession: StudyReviewSession) => {
  if (reviewSession.masteryAnimation) return true;
  if (!reviewSession.revealed) return false;
  if (reviewSession.editing) return false;
  return true;
};

const isDisplayedCardRevealed = (reviewSession: StudyReviewSession) => {
  if (reviewSession.masteryAnimation !== null) return true;
  return reviewSession.revealed;
};

const StudyFocusExperience = ({
  capabilitiesQuery,
  isDeleteConfirmOpen,
  lessonPreview,
  navigate,
  onCloseDeleteConfirm,
  onOpenDeleteConfirm,
  reviewSession,
  runBackgroundTask,
}: {
  capabilitiesQuery: ReturnType<typeof useStudyCapabilities>;
  isDeleteConfirmOpen: boolean;
  lessonPreview: ReturnType<typeof useLessonPreview>;
  navigate: Navigate;
  onCloseDeleteConfirm: () => void;
  onOpenDeleteConfirm: () => void;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
}) => {
  const [replayHost, setReplayHost] = useState<HTMLDivElement | null>(null);
  const showGradeTray = isGradeTrayVisible(reviewSession);
  const displayedCard = reviewSession.masteryAnimation?.card ?? reviewSession.currentCard;
  const displayedCardIsRevealed = isDisplayedCardRevealed(reviewSession);
  const showQuizSurface = isQuizSurfaceVisible(reviewSession);
  const sessionFinished = hideFocusHeader(reviewSession);
  return (
    <>
      {/* Keep horizontal overflow hidden: clip breaks Chromium hit-testing on tall cards. */}
      <div
        className={`study-washi-backdrop ${sessionFinished ? 'study-washi-complete' : 'fixed inset-0 z-[60] overflow-hidden'}`}
        data-study-session-active={!sessionFinished}
      >
        <StudyReplayMount.Provider value={showQuizSurface ? setReplayHost : null}>
          <StudyReplayHost.Provider value={replayHost}>
            <section className="study-washi-viewport">
              <div
                data-testid="study-focus-shell"
                className="study-washi-session study-focus-shell relative mx-auto flex min-h-0 max-w-7xl flex-col overflow-x-hidden"
              >
                <StudyCapabilitiesError
                  isError={capabilitiesQuery.isError}
                  isRetrying={capabilitiesQuery.isFetching}
                  onRetry={() => capabilitiesQuery.refetch().catch(() => undefined)}
                />
                <StudyFocusHeader
                  navigate={navigate}
                  reviewSession={reviewSession}
                  runBackgroundTask={runBackgroundTask}
                />
                <StudyPracticeBanner reviewSession={reviewSession} />
                <StudyLessonContent
                  lessonPreview={lessonPreview}
                  reviewSession={reviewSession}
                  runBackgroundTask={runBackgroundTask}
                />
                <StudyFocusSessionStatus
                  displayedCard={displayedCard}
                  masteryAnimationActive={Boolean(reviewSession.masteryAnimation)}
                  onFinishReview={reviewSession.finishReviewSession}
                  reviewSession={reviewSession}
                  runBackgroundTask={runBackgroundTask}
                  showQuizSurface={showQuizSurface}
                />
                <StudyFocusedCard
                  cardAuthoringCapabilities={capabilitiesQuery.data?.cardAuthoring}
                  displayedCard={displayedCard}
                  displayedCardIsRevealed={displayedCardIsRevealed}
                  onDelete={onOpenDeleteConfirm}
                  reviewSession={reviewSession}
                  runBackgroundTask={runBackgroundTask}
                  showGradeTray={showGradeTray}
                  showQuizSurface={showQuizSurface}
                />
              </div>
            </section>
          </StudyReplayHost.Provider>
        </StudyReplayMount.Provider>
      </div>
      <StudyDeleteConfirm
        isOpen={isDeleteConfirmOpen}
        onClose={onCloseDeleteConfirm}
        reviewSession={reviewSession}
        runBackgroundTask={runBackgroundTask}
      />
    </>
  );
};

const StudyDashboard = ({
  capabilitiesQuery,
  lessonPreview,
  overviewQuery,
  reviewSession,
  runBackgroundTask,
}: {
  capabilitiesQuery: ReturnType<typeof useStudyCapabilities>;
  lessonPreview: ReturnType<typeof useLessonPreview>;
  overviewQuery: ReturnType<typeof useStudyOverview>;
  reviewSession: StudyReviewSession;
  runBackgroundTask: BackgroundTaskRunner;
}) => {
  const availableCount =
    (overviewQuery.data?.failedDueCount ?? 0) + (overviewQuery.data?.dueCount ?? 0);
  return (
    <>
      <StudyCapabilitiesError
        isError={capabilitiesQuery.isError}
        isRetrying={capabilitiesQuery.isFetching}
        onRetry={() => capabilitiesQuery.refetch().catch(() => undefined)}
      />
      <StudyOverviewDashboard
        overview={overviewQuery.data}
        reviewAvailableCount={availableCount}
        loading={overviewQuery.isLoading}
        error={overviewQuery.error instanceof Error ? overviewQuery.error : null}
        onBeginReview={() => {
          runBackgroundTask(() => reviewSession.enterFocusMode('reviews'), {
            label: 'Study session start',
          });
        }}
        onBeginLesson={(pileId) => {
          lessonPreview.setIndex(0);
          runBackgroundTask(() => reviewSession.enterFocusMode('lessons', { pileId }), {
            label: 'Study lesson start',
          });
        }}
        isStartingSession={reviewSession.sessionLoading}
      />
    </>
  );
};

const StudyPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isFeatureEnabled } = useFeatureFlags();
  const enabled = isFeatureEnabled('flashcardsEnabled');
  const overviewQuery = useStudyOverview({ enabled });
  const capabilitiesQuery = useStudyCapabilities(enabled);
  const reviewSession = useStudyReviewSession();
  const { start: startActivity, stop: stopActivity } = useStudyActivityActions();
  const runBackgroundTask = useStudyBackgroundTask();
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const startReviewTimer = useCallback(
    () =>
      startActivity({
        activity: 'card_review',
        source: 'automatic',
        name: reviewSession.sessionKind === 'lessons' ? 'Lessons' : 'Card reviews',
      }),
    [reviewSession.sessionKind, startActivity]
  );
  const stopReviewTimer = useCallback(() => stopActivity('card_review'), [stopActivity]);
  useAutomaticStudyActivity(reviewSession.focusMode, startReviewTimer, stopReviewTimer);
  const lessonPreview = useLessonPreview({
    enabled,
    lessonCohortId: searchParams.get('lessonCohortId'),
    reviewSession,
    runBackgroundTask,
    searchParams,
    setSearchParams,
  });

  if (!enabled) return <StudyDisabled />;
  if (reviewSession.focusMode) {
    return (
      <StudyFocusExperience
        capabilitiesQuery={capabilitiesQuery}
        isDeleteConfirmOpen={isDeleteConfirmOpen}
        lessonPreview={lessonPreview}
        navigate={navigate}
        onCloseDeleteConfirm={() => setIsDeleteConfirmOpen(false)}
        onOpenDeleteConfirm={() => setIsDeleteConfirmOpen(true)}
        reviewSession={reviewSession}
        runBackgroundTask={runBackgroundTask}
      />
    );
  }
  return (
    <StudyDashboard
      capabilitiesQuery={capabilitiesQuery}
      lessonPreview={lessonPreview}
      overviewQuery={overviewQuery}
      reviewSession={reviewSession}
      runBackgroundTask={runBackgroundTask}
    />
  );
};

export default StudyPage;
