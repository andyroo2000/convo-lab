import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { StudyCardSummary } from '@languageflow/shared/src/types';

import type { StudyLessonPhase as StudyLessonPhaseValue } from '../../hooks/useStudyReviewSessionState';
import type { StudySessionKind } from '../../hooks/useStudySessionLoader';
import { hasBlockingShortcutState, shouldIgnoreGlobalShortcut } from '../../lib/keyboardShortcuts';
import type { AudioPlayerHandle } from './StudyCardPreview';
import StudyLessonFace from './StudyLessonFace';
import StudyRotatingLessonPreview from './StudyRotatingLessonPreview';
import { needsFrozenStudyAttempt } from '../../lib/rotatingStudyCard';
import type { ClozeLessonScope } from '../../lib/clozePilotApi';

interface LessonNavigation {
  index: number;
  total: number;
  onNext: () => void;
  onPrevious: () => void;
  onStartQuiz: () => void;
}

export interface StudyLessonPreviewProps extends LessonNavigation {
  card: StudyCardSummary | null;
  lessonScope?: ClozeLessonScope;
}

function useLessonArrowKeys(onPrevious?: () => void, onNext?: () => void) {
  useEffect(() => {
    const shortcuts = new Map([
      ['ArrowLeft', onPrevious],
      ['ArrowRight', onNext],
    ]);
    const handleKey = (event: KeyboardEvent) => {
      const move = shortcuts.get(event.key);
      if (!move) return;
      if (event.isComposing || hasBlockingShortcutState(event)) return;
      event.preventDefault();
      move();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onNext, onPrevious]);
}

const LessonPositionDots = ({ index, total }: Pick<LessonNavigation, 'index' | 'total'>) => (
  <div
    aria-hidden="true"
    className="mr-auto hidden max-w-[45%] flex-wrap items-center gap-1.5 sm:flex"
  >
    {Array.from({ length: total }, (_, position) => (
      <span
        key={position}
        className={
          position === index
            ? 'h-2 w-[22px] rounded-full bg-[#527d47]'
            : 'size-2 rounded-full bg-[#d6dfc8]'
        }
      />
    ))}
  </div>
);

const StudyLessonPreviewNavigation = ({
  index,
  total,
  onNext,
  onPrevious,
  onStartQuiz,
  disabled,
}: LessonNavigation & { disabled?: boolean }) => {
  const { t } = useTranslation('study');
  const last = index + 1 === total;

  useLessonArrowKeys(index === 0 ? undefined : onPrevious, last || disabled ? undefined : onNext);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#c9cfc0] pt-4 text-base sm:text-lg font-medium">
      <LessonPositionDots index={index} total={total} />
      <button
        type="button"
        onClick={onPrevious}
        disabled={index === 0}
        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#9cad95] px-3 text-[#376646] hover:bg-[#eaf0e0] disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-32 sm:justify-center sm:gap-2 sm:px-5"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {t('lesson.previous')}
      </button>
      <button
        type="button"
        onClick={last ? onStartQuiz : onNext}
        disabled={disabled}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#376646] px-4 text-white hover:bg-[#284d35] disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-32 sm:px-5"
      >
        {last ? t('lesson.startQuiz') : t('lesson.next')}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
};

const useLessonAudioShortcut = () => {
  const audioRef = useRef<AudioPlayerHandle | null>(null);
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      if (event.isComposing) return;
      if (shouldIgnoreGlobalShortcut(event)) return;
      const player = audioRef.current;
      if (!player) return;
      event.preventDefault();
      player.play().catch(() => undefined);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
  return audioRef;
};

const StudyLessonCard = ({ card, lessonScope, ...navigation }: StudyLessonPreviewProps) => {
  const { t } = useTranslation('study');
  const audioRef = useLessonAudioShortcut();
  if (!card) return <p className="my-auto py-8 text-center">{t('lesson.noneAvailable')}</p>;
  if (needsFrozenStudyAttempt(card)) {
    return (
      <StudyRotatingLessonPreview card={card} scope={lessonScope} audioRef={audioRef}>
        {(ready) => <StudyLessonPreviewNavigation {...navigation} disabled={!ready} />}
      </StudyRotatingLessonPreview>
    );
  }
  return (
    <>
      <StudyLessonFace key={card.id} card={card} audioRef={audioRef} />
      <StudyLessonPreviewNavigation {...navigation} />
    </>
  );
};

export const StudyLessonPreview = (props: StudyLessonPreviewProps) => {
  const { card, index, total } = props;
  const { t } = useTranslation('study');
  return (
    <div className="mx-auto min-h-0 w-full max-w-[54.5rem] flex-1 overflow-y-auto px-3 pb-6 sm:px-6">
      <article className="flex min-h-[min(31rem,75dvh)] flex-col rounded-2xl border border-t-4 border-[#c2ccb6] border-t-[#819e87] bg-[#fffdf4] p-4 font-['Crimson_Pro','Noto_Serif_JP',Georgia,serif] text-lg text-[#25483b] sm:min-h-[min(27rem,75dvh)] sm:px-[34px] sm:py-[clamp(.75rem,5dvh,1.5rem)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-[inherit] text-2xl font-bold sm:text-[2rem]">
            {t('lesson.previewTitle')}
          </h2>
          <span role="status" className="text-base font-medium text-[#53684f] sm:text-lg">
            {card && t('lesson.cardPosition', { current: index + 1, total })}
          </span>
        </div>
        <StudyLessonCard {...props} />
      </article>
    </div>
  );
};

export interface StudyLessonCompleteProps {
  anotherBatchLabel: string;
  description: string;
  finishLabel: string;
  onAnotherBatch: () => void;
  onFinish: () => void;
  title: string;
}

export const StudyLessonComplete = ({
  anotherBatchLabel,
  description,
  finishLabel,
  onAnotherBatch,
  onFinish,
  title,
}: StudyLessonCompleteProps) => (
  <div className="flex min-h-[60vh] flex-1 items-center justify-center">
    <div className="max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-gray-200">
      <h2 className="text-3xl font-bold text-navy">{title}</h2>
      <p className="mt-3 text-gray-600">{description}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={onAnotherBatch}
          className="rounded-full bg-emerald-700 px-6 py-3 font-bold text-white"
        >
          {anotherBatchLabel}
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="rounded-full border border-gray-300 px-6 py-3 font-bold text-navy"
        >
          {finishLabel}
        </button>
      </div>
    </div>
  </div>
);

interface StudyLessonPhaseProps {
  active: boolean;
  complete: StudyLessonCompleteProps;
  lessonPhase: StudyLessonPhaseValue;
  masteryAnimationActive: boolean;
  preview: StudyLessonPreviewProps;
  sessionKind: StudySessionKind;
  sessionLoading: boolean;
}

export const StudyLessonPhase = ({
  active,
  complete,
  lessonPhase,
  masteryAnimationActive,
  preview,
  sessionKind,
  sessionLoading,
}: StudyLessonPhaseProps) => {
  if (!active || sessionKind !== 'lessons') return null;
  if (lessonPhase === 'preview' && !sessionLoading) {
    return <StudyLessonPreview {...preview} />;
  }
  if (lessonPhase === 'complete' && !masteryAnimationActive) {
    return <StudyLessonComplete {...complete} />;
  }
  return null;
};
