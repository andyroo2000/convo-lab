import type { ReactNode } from 'react';
import { ArrowLeft, Layers2, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface StudyReviewHeaderProps {
  progress: { completed: number; total: number };
  counts: {
    failedDue: number;
    reviewRemaining: number;
    newRemaining: number;
  };
  preview?: boolean;
  actions?: ReactNode;
  onExit: () => void;
  exitLabel?: string;
  exitDisabled?: boolean;
}

const SessionExitButton = ({
  exitLabel,
  preview,
  exitDisabled,
  onExit,
}: Pick<StudyReviewHeaderProps, 'exitLabel' | 'preview' | 'exitDisabled' | 'onExit'>) => {
  const { t, i18n } = useTranslation('study');
  const exit = exitLabel ?? t('reviewHeader.exit');
  const ExitIcon = exitLabel ? ArrowLeft : X;
  const longLabel = Boolean(exitLabel) || i18n.language === 'ja';
  return (
    <button
      type="button"
      onClick={onExit}
      disabled={exitDisabled}
      className="study-session-exit min-w-11 justify-center"
      aria-label={exit}
      title={exit}
    >
      {preview ? (
        <span>{exit}</span>
      ) : (
        <>
          <span className={longLabel ? 'max-[460px]:hidden' : 'max-[365px]:hidden'}>{exit}</span>
          <ExitIcon
            className={longLabel ? 'hidden max-[460px]:block' : 'hidden max-[365px]:block'}
            size={22}
            aria-hidden="true"
          />
        </>
      )}
    </button>
  );
};

const StudyReviewHeader = ({
  progress,
  counts,
  preview,
  actions,
  onExit,
  exitLabel,
  exitDisabled,
}: StudyReviewHeaderProps) => {
  const { t } = useTranslation('study');
  const remaining = counts.reviewRemaining + counts.newRemaining;
  const countLabel = t('reviewHeader.queueCounts', { failed: counts.failedDue, remaining });

  return (
    <header
      className={
        preview
          ? 'study-session-toolbar mx-auto w-full !max-w-[54.5rem] !px-3 !py-3 sm:!px-6 sm:!py-4'
          : 'study-session-toolbar max-[420px]:!gap-x-1'
      }
      data-testid="study-review-header"
    >
      <SessionExitButton
        exitLabel={exitLabel}
        preview={preview}
        exitDisabled={exitDisabled}
        onExit={onExit}
      />
      {!preview && (
        <div
          className="study-queue-counts"
          data-testid="study-review-metrics"
          role="group"
          aria-label={countLabel}
          title={countLabel}
        >
          <span className="study-count-failed" aria-hidden="true">
            <RotateCcw size={15} />
            {counts.failedDue}
          </span>
          <span aria-hidden="true">·</span>
          <span aria-hidden="true">
            <Layers2 size={15} />
            {remaining}
          </span>
        </div>
      )}
      <div className="ml-auto">{actions}</div>
      {!preview && progress.total > 0 && (
        <div className="study-session-progress">
          <div
            className="study-session-progress-track"
            role="progressbar"
            aria-label={t('reviewHeader.progress')}
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.completed}
            aria-valuetext={t('reviewHeader.completed', progress)}
          >
            <div style={{ width: `${String((100 * progress.completed) / progress.total)}%` }} />
          </div>
        </div>
      )}
    </header>
  );
};

export default StudyReviewHeader;
