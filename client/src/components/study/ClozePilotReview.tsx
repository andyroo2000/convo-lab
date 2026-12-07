import { useTranslation } from 'react-i18next';
import useClozePilot from '../../hooks/useClozePilot';
import useClozePilotShortcuts from '../../hooks/useClozePilotShortcuts';
import type { ClozePilotAttempt, ClozePilotTarget } from '../../lib/clozePilotApi';
import { StudyCardFace } from './StudyCardPreview';
import StudyGradeButtons from './StudyGradeButtons';
import StudyReviewActions from './StudyReviewActions';
import './studyWashi.css';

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
  const revealed = attempt.status === 'revealed';
  useClozePilotShortcuts({ enabled: !disabled, revealed, act });
  return (
    <>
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
          onClick={() => act('reveal')}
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
}: {
  target: ClozePilotTarget;
  disabled: boolean;
  refresh: PilotSession['refresh'];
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

const ClozePilotReview = ({ targetId }: { targetId: string }) => {
  const { t } = useTranslation('study');
  const { view, busy, error, retry, practice, act, refresh } = useClozePilot(targetId);
  const disabled = busy || Boolean(retry);
  return (
    <div className="space-y-4" aria-busy={busy}>
      {practice && <p role="status">{t('clozePolicy.practice')}</p>}
      {error && (
        <div className="space-y-2">
          <p role="alert">{error}</p>
          <button
            type="button"
            className="app-button-secondary"
            disabled={busy}
            onClick={() => refresh()}
          >
            {t('clozePilot.reload')}
          </button>
        </div>
      )}
      {retry && (
        <button
          type="button"
          className="app-button-secondary"
          disabled={busy}
          onClick={() => retry()}
        >
          {t('clozePilot.retry')}
        </button>
      )}
      {view &&
        (view.attempt ? (
          <ClozePilotCard attempt={view.attempt} disabled={disabled} act={act} />
        ) : (
          <ClozePilotWaiting target={view.target} disabled={disabled} refresh={refresh} />
        ))}
    </div>
  );
};
export default ClozePilotReview;
