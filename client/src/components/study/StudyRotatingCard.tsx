import type { RotatingCard } from '../../hooks/useStudyRotatingReview';
import type { ClozeReviewOptions } from '../../hooks/useClozePilot';
import ClozePilotReview from './ClozePilotReview';

const StudyRotatingCard = ({
  card,
  visible,
  ...options
}: {
  card: RotatingCard;
  visible: boolean;
} & ClozeReviewOptions) => {
  if (!visible) return null;
  if (!card.clozeTargetId)
    return <p role="alert">This card needs updated review data. Reload your reviews.</p>;
  const lessonRetry = options.lessonPhase === 'quiz' ? card.lessonRetry : undefined;
  return (
    <ClozePilotReview
      key={lessonRetry?.priorAttemptId}
      targetId={card.clozeTargetId}
      cardId={card.syncId ?? card.id}
      {...options}
      lessonRetry={lessonRetry}
    />
  );
};

export default StudyRotatingCard;
