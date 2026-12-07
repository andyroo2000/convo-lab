import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useClozePilot, { type ClozeReviewOptions } from '../../hooks/useClozePilot';
import useClozePilotShortcuts from '../../hooks/useClozePilotShortcuts';
import type { ClozePilotAttempt, ClozePilotTarget } from '../../lib/clozePilotApi';
import { StudyCardFace } from './StudyCardPreview';
import StudyGradeButtons from './StudyGradeButtons';
import StudyReviewActions from './StudyReviewActions';
import './studyWashi.css';
import StudyAudioExposureContext from './studyAudioExposureContext';

type PilotSession = ReturnType<typeof useClozePilot>;

const ClozePilotCard = ({
  attempt,
  disabled,
  act,
}: {
  attempt: ClozePilotAttempt;
  disabled: boolean;
  act: PilotSession['act'];
}) => {
  const { t } = useTranslation('study');
  const [quizRevealed, setQuizRevealed] = useState(false);
  const revealed = attempt.status === 'revealed' && (!attempt.initialLearning || quizRevealed);
  const answer = (action: Parameters<PilotSession['act']>[0]) => {
    if (action === 'reveal') {
      setQuizRevealed(true);
      if (attempt.status === 'revealed') return Promise.resolve();
    }
    return act(action);
  };
  useClozePilotShortcuts({ enabled: !disabled, revealed, act: answer });
  return (
    <>
      {attempt.practice && <p role="status">{t('clozePilot.practiceMode')}</p>}
      <div className="flex justify-end">
        <StudyReviewActions
          card={attempt.card}
          disabled={disabled}
          onBury={() => act('bury')}
          buryLabel={t('clozePilot.bury')}
          onReportContext={attempt.contextId ? () => act('report') : undefined}
        />
      </div>
      <div className="study-washi-sheet">
        <StudyCardFace
          key={`${attempt.id}:${revealed}`}
          card={attempt.card}
          side={revealed ? 'back' : 'front'}
          inlineAnswerAudio
        />
      </div>
      {revealed ? (
        <StudyGradeButtons disabled={disabled} onGrade={(grade) => act(grade)} />
      ) : (
        <button
          type="button"
          className="app-button-primary"
          disabled={disabled}
          onClick={() => answer('reveal')}
        >
          {t('focus.reveal')}
        </button>
      )}
    </>
  );
};

const ClozePilotWaiting = ({
  target,
  disabled,
  refresh,
  practise,
}: {
  target: ClozePilotTarget;
  disabled: boolean;
  refresh: PilotSession['refresh'];
  practise: PilotSession['practise'];
}) => {
  const { t } = useTranslation('study');
  return (
    <div className="space-y-3">
      <p>{t('clozePilot.waiting')}</p>
      <ul>
        {target.cards.map((card) => (
          <li key={card.id}>
            {t(`clozePilot.${card.kind}`)}:{' '}
            {card.availableAt
              ? new Date(card.availableAt).toLocaleString()
              : t(`clozePolicy.reasons.${card.policyReason ?? 'unavailable'}`)}
            <button
              type="button"
              className="app-button-secondary ml-2"
              disabled={disabled}
              onClick={() => practise(card.id)}
            >
              {t('clozePilot.practiseAnyway')}
            </button>
          </li>
        ))}
      </ul>
      <p>{t('clozePilot.separation')}</p>
      <button
        type="button"
        className="app-button-secondary"
        disabled={disabled}
        onClick={() => refresh()}
      >
        {t('clozePilot.check')}
      </button>
    </div>
  );
};

const ClozeReviewFeedback = ({ session }: { session: PilotSession }) => {
  const { t } = useTranslation('study');
  const { error, retry, busy, practice, refresh } = session;
  return (
    <>
      {practice && <p role="status">{t('clozePolicy.practice')}</p>}
      {error && <p role="alert">{error}</p>}
      {retry ? (
        <button
          type="button"
          className="app-button-secondary"
          disabled={busy}
          onClick={() => retry()}
        >
          {t('clozePilot.retry')}
        </button>
      ) : (
        error && (
          <button
            type="button"
            className="app-button-secondary"
            disabled={busy}
            onClick={() => refresh()}
          >
            {t('clozePilot.reload')}
          </button>
        )
      )}
    </>
  );
};

const ClozeContinueQueue = ({
  session,
  integrated,
}: {
  session: PilotSession;
  integrated: boolean;
}) => {
  const { t } = useTranslation('study');
  if (!integrated) return null;
  if (!session.view || session.view.attempt) return null;
  return (
    <button
      type="button"
      className="app-button-primary"
      disabled={session.busy || Boolean(session.retry)}
      onClick={() => session.continueQueue()}
    >
      {t('clozePilot.continueQueue', { defaultValue: 'Continue reviews' })}
    </button>
  );
};

const ClozePilotReview = ({ targetId, ...options }: { targetId: string } & ClozeReviewOptions) => {
  const session = useClozePilot(targetId, options);
  const { view, busy, retry, act, refresh, practise } = session;
  const disabled = busy || Boolean(retry);
  return (
    <div className="space-y-4" aria-busy={busy}>
      <ClozeReviewFeedback session={session} />
      <ClozeContinueQueue session={session} integrated={Boolean(options.onComplete)} />
      {view &&
        (view.attempt ? (
          <StudyAudioExposureContext.Provider value={session.beforePlayback}>
            <ClozePilotCard
              key={view.attempt.id}
              attempt={view.attempt}
              disabled={disabled}
              act={act}
            />
          </StudyAudioExposureContext.Provider>
        ) : (
          <ClozePilotWaiting
            target={view.target}
            disabled={disabled}
            refresh={refresh}
            practise={practise}
          />
        ))}
    </div>
  );
};
export default ClozePilotReview;
