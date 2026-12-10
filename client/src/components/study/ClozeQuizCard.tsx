import type { StudyMediaRef } from '@languageflow/shared/src/types';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ClozeQuizAudio from './ClozeQuizAudio';
import type useClozePilot from '../../hooks/useClozePilot';
import useClozePilotShortcuts from '../../hooks/useClozePilotShortcuts';
import type { ClozePilotAttempt } from '../../lib/clozePilotApi';
import useClozeQuizLayout from './useClozeQuizLayout';
import { StudyCardFace, type AudioPlayerHandle } from './StudyCardPreview';
import StudyGradeButtons from './StudyGradeButtons';
import StudyReviewActions from './StudyReviewActions';

type PilotSession = ReturnType<typeof useClozePilot>;

function useRevealedAudio(ready: boolean) {
  const player = useRef<AudioPlayerHandle>(null);
  const played = useRef(false);
  useEffect(() => {
    if (!ready || played.current) return;
    if (!player.current) return;
    played.current = true;
    player.current.play();
  }, [ready]);
  return player;
}

type ClozeCardProps = {
  attempt: ClozePilotAttempt;
  disabled: boolean;
  act: PilotSession['act'];
};

function useQuizReveal({ attempt, disabled, act }: ClozeCardProps) {
  const [quizRevealed, setQuizRevealed] = useState(false);
  const revealed = attempt.status === 'revealed' && (!attempt.initialLearning || quizRevealed);
  const layout = useClozeQuizLayout();
  const answerAudioRef = useRevealedAudio(
    layout.face === 'mobile-focus' && quizRevealed && revealed && !disabled
  );
  const answer = (action: Parameters<PilotSession['act']>[0]) => {
    if (action === 'reveal') {
      setQuizRevealed(true);
      if (attempt.status === 'revealed') return Promise.resolve();
    }
    return act(action);
  };
  useClozePilotShortcuts({ enabled: !disabled, revealed, act: answer });
  return { layout, revealed, answerAudioRef, answer };
}

const ClozeQuizActions = ({
  layout,
  revealed,
  disabled,
  act,
  onReveal,
}: Pick<ClozeCardProps, 'disabled' | 'act'> & {
  layout: ReturnType<typeof useClozeQuizLayout>;
  revealed: boolean;
  onReveal: () => void;
}) => {
  const { t } = useTranslation('study');
  return (
    <div className={layout.tray}>
      {revealed ? (
        <StudyGradeButtons disabled={disabled} onGrade={(grade) => act(grade)} />
      ) : (
        <button type="button" className={layout.reveal} disabled={disabled} onClick={onReveal}>
          {t('focus.reveal')}
        </button>
      )}
    </div>
  );
};

function withQuizAudio(card: ClozePilotAttempt['card'], audio: StudyMediaRef | null) {
  return audio
    ? {
        ...card,
        prompt: { ...card.prompt, cueAudio: null },
        answer: { ...card.answer, answerAudio: audio },
        presentation: card.presentation && {
          ...card.presentation,
          answer: { ...card.presentation.answer, audio },
        },
      }
    : card;
}

function editExample(target: string, context: string | null) {
  if (!context) return undefined;
  const query = new URLSearchParams({ edit: 'contexts', target, context });
  return () => window.open(`/app/study/cloze-pilot?${query}`, '_blank', 'noopener,noreferrer');
}

const ClozeQuizCard = ({ target, attempt, disabled, act }: ClozeCardProps & { target: string }) => {
  const { t } = useTranslation('study');
  const [editing, setEditing] = useState<string | null>(null);
  const [audio, setAudio] = useState<StudyMediaRef | null>(null);
  const { layout, revealed, answerAudioRef, answer } = useQuizReveal({
    attempt,
    disabled: disabled || Boolean(editing),
    act,
  });
  if (editing)
    return (
      <ClozeQuizAudio
        target={target}
        contextId={editing}
        attempt={attempt}
        onClose={() => setEditing(null)}
        onSaved={(next) => {
          setAudio(next);
          setEditing(null);
        }}
      />
    );
  return (
    <>
      {attempt.practice && <p role="status">{t('clozePilot.practiceMode')}</p>}
      <div className="mx-auto flex w-full max-w-[680px] justify-end">
        <StudyReviewActions
          card={attempt.card}
          disabled={disabled}
          onEditExample={editExample(target, attempt.contextId)}
          onBury={() => act('bury')}
          onRegenerateAudio={
            revealed && attempt.contextId ? () => setEditing(attempt.contextId) : undefined
          }
          buryLabel={t('clozePilot.bury')}
          onReportContext={attempt.contextId ? () => act('report') : undefined}
        />
      </div>
      <div className={revealed ? 'study-washi-sheet' : 'study-washi-sheet study-washi-prompt'}>
        <StudyCardFace
          key={`${attempt.id}:${revealed}`}
          card={withQuizAudio(attempt.card, audio)}
          side={revealed ? 'back' : 'front'}
          layout={layout.face}
          answerAudioRef={answerAudioRef}
          inlineAnswerAudio
        />
      </div>
      <ClozeQuizActions
        layout={layout}
        revealed={revealed}
        disabled={disabled}
        act={act}
        onReveal={() => answer('reveal')}
      />
    </>
  );
};

export default ClozeQuizCard;
