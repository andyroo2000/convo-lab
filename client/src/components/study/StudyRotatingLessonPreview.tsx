import type { ReactNode } from 'react';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import useClozePilot from '../../hooks/useClozePilot';
import type { ClozeLessonScope } from '../../lib/clozePilotApi';
import StudyLessonFace, { type LessonFaceProps } from './StudyLessonFace';
import StudyAudioExposureContext from './studyAudioExposureContext';

interface RotatingPreviewProps extends LessonFaceProps {
  scope?: ClozeLessonScope;
  children: (ready: boolean) => ReactNode;
}

const FrozenLesson = ({
  audioRef,
  card,
  scope,
  children,
}: RotatingPreviewProps & { card: StudyCardSummary & { clozeTargetId: string } }) => {
  const session = useClozePilot(card.clozeTargetId, {
    cardId: card.syncId ?? card.id,
    lessonPhase: 'preview',
    lessonScope: scope,
  });
  const attempt = session.view?.attempt;
  const ready = Boolean(attempt?.initialLearning && attempt.status === 'revealed');
  const waiting = !session.busy && !session.error && !ready;
  return (
    <div className="flex flex-1 flex-col" aria-busy={session.busy}>
      {!ready && (
        <div className="my-auto space-y-4 py-9">
          {session.busy && (
            <div
              className="mx-auto size-7 rounded-full border-[3px] border-[#c2ccb6] border-t-[#376646] motion-safe:animate-spin"
              aria-hidden="true"
            />
          )}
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
        </div>
      )}
      {ready && attempt && (
        <StudyAudioExposureContext.Provider value={session.beforePlayback}>
          <StudyLessonFace card={attempt.card} audioRef={audioRef} />
        </StudyAudioExposureContext.Provider>
      )}
      {children(ready && !session.busy && !session.retry)}
    </div>
  );
};

const StudyRotatingLessonPreview = ({ card, ...props }: RotatingPreviewProps) => {
  if (!card.clozeTargetId) return <p role="alert">Reload lessons to update this card.</p>;
  return (
    <FrozenLesson key={card.id} card={{ ...card, clozeTargetId: card.clozeTargetId }} {...props} />
  );
};
export default StudyRotatingLessonPreview;
