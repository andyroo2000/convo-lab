import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type useClozePilot from '../../hooks/useClozePilot';
import useClozePilotShortcuts from '../../hooks/useClozePilotShortcuts';
import type { ClozePilotAttempt } from '../../lib/clozePilotApi';
import useClozeQuizLayout from './useClozeQuizLayout';
import { StudyCardFace, type AudioPlayerHandle } from './StudyCardPreview';
import StudyGradeButtons from './StudyGradeButtons';
import LinkedClozeContextEditor from './LinkedClozeContextEditor';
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
  selectedGrade: PilotSession['selectedGrade'];
};

function useQuizReveal({ attempt, disabled, act }: Omit<ClozeCardProps, 'selectedGrade'>) {
  const [quizRevealed, setQuizRevealed] = useState(false);
  const revealed = quizRevealed && attempt.status === 'revealed';
  const layout = useClozeQuizLayout();
  const answerAudioRef = useRevealedAudio(layout.face === 'mobile-focus' && revealed && !disabled);
  const answer = (action: Parameters<PilotSession['act']>[0]) => {
    if (action === 'reveal') {
      setQuizRevealed(true);
      if (attempt.status === 'revealed') return Promise.resolve();
    }
    return act(action);
  };
  useClozePilotShortcuts({
    enabled: !disabled,
    revealed,
    act: answer,
    replayAnswer: () => answerAudioRef.current?.play(),
  });
  return { layout, revealed, answerAudioRef, answer };
}

const ClozeQuizActions = ({
  layout,
  revealed,
  disabled,
  act,
  selectedGrade,
  onReveal,
}: Pick<ClozeCardProps, 'disabled' | 'act' | 'selectedGrade'> & {
  layout: ReturnType<typeof useClozeQuizLayout>;
  revealed: boolean;
  onReveal: () => void;
}) => {
  const { t } = useTranslation('study');
  return (
    <div className={layout.tray}>
      {revealed ? (
        <StudyGradeButtons
          selectedGrade={selectedGrade}
          disabled={disabled}
          onGrade={(grade) => act(grade)}
        />
      ) : (
        <button type="button" className={layout.reveal} disabled={disabled} onClick={onReveal}>
          {t('focus.reveal')}
        </button>
      )}
    </div>
  );
};

const ReviewStatus = ({ saved, practice }: { saved: boolean; practice: boolean }) => {
  const { t } = useTranslation('study');
  return (
    <>
      {saved && <p role="status">{t('clozePilot.editSaved')}</p>}
      {practice && <p role="status">{t('clozePilot.practiceMode')}</p>}
    </>
  );
};

const ClozeQuizCard = ({
  target,
  attempt,
  disabled,
  act,
  selectedGrade,
}: ClozeCardProps & { target: string }) => {
  const { t } = useTranslation('study');
  const [editing, setEditing] = useState(false);
  const [previewed, setPreviewed] = useState(false);
  const [saved, setSaved] = useState(false);
  const { layout, revealed, answerAudioRef, answer } = useQuizReveal({
    attempt,
    disabled: disabled || editing,
    act,
  });
  if (editing && attempt.contextId) {
    return (
      <div className="mx-auto w-full max-w-[680px] text-left">
        <LinkedClozeContextEditor
          key={attempt.contextId}
          targetId={target}
          contextId={attempt.contextId}
          onPreviewed={() => setPreviewed(true)}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setSaved(true);
            setEditing(false);
          }}
        />
      </div>
    );
  }
  return (
    <>
      <ReviewStatus saved={saved} practice={Boolean(attempt.practice) || previewed} />
      <div className="relative z-10 mx-auto flex w-full max-w-[680px] justify-end">
        <StudyReviewActions
          card={attempt.card}
          disabled={disabled}
          onEditExample={attempt.contextId ? () => setEditing(true) : undefined}
          onBury={() => act('bury')}
          buryLabel={t('clozePilot.bury')}
          onReportContext={attempt.contextId ? () => act('report') : undefined}
        />
      </div>
      <div className={revealed ? 'study-washi-sheet' : 'study-washi-sheet study-washi-prompt'}>
        <StudyCardFace
          key={`${attempt.id}:${revealed}`}
          card={attempt.card}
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
        selectedGrade={selectedGrade}
        onReveal={() => answer('reveal')}
      />
    </>
  );
};

export default ClozeQuizCard;
