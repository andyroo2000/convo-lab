import type { ReactNode } from 'react';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import useClozePilot from '../../hooks/useClozePilot';
import type { ClozeLessonScope } from '../../lib/clozePilotApi';
import { StudyCardFace } from './StudyCardPreview';
import StudyAudioExposureContext from './studyAudioExposureContext';

const FrozenLesson = ({
  card,
  scope,
  children,
}: {
  card: StudyCardSummary & { clozeTargetId: string };
  scope?: ClozeLessonScope;
  children: (ready: boolean) => ReactNode;
}) => {
  const session = useClozePilot(card.clozeTargetId, {
    cardId: card.syncId ?? card.id,
    lessonPhase: 'preview',
    lessonScope: scope,
  });
  const attempt = session.view?.attempt;
  const ready = Boolean(attempt?.initialLearning && attempt.status === 'revealed');
  const waiting = !session.busy && !session.error && !ready;
  return (
    <div className="space-y-4" aria-busy={session.busy}>
      {session.error && <p role="alert">{session.error}</p>}
      {waiting && <p role="status">This word is not available for a lesson right now.</p>}
      {(session.error || waiting) && (
        <button
          type="button"
          className="app-button-secondary"
          disabled={session.busy}
          onClick={() => (session.retry ?? session.refresh)()}
        >
          Retry lesson
        </button>
      )}
      {ready && attempt && (
        <StudyAudioExposureContext.Provider value={session.beforePlayback}>
          <StudyCardFace card={attempt.card} side="back" layout="mobile-focus" inlineAnswerAudio />
        </StudyAudioExposureContext.Provider>
      )}
      {children(ready && !session.busy && !session.retry)}
    </div>
  );
};

const StudyRotatingLessonPreview = ({
  card,
  ...props
}: {
  card: StudyCardSummary;
  scope?: ClozeLessonScope;
  children: (ready: boolean) => ReactNode;
}) => {
  if (!card.clozeTargetId) return <p role="alert">Reload lessons to update this card.</p>;
  return (
    <FrozenLesson key={card.id} card={{ ...card, clozeTargetId: card.clozeTargetId }} {...props} />
  );
};
export default StudyRotatingLessonPreview;
