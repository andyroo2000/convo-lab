import type { StudyCardSummary } from '@languageflow/shared/src/types';
import type { ClozeReviewOptions } from '../../hooks/useClozePilot';
import ClozePilotReview from './ClozePilotReview';

const StudyRotatingCard = ({
  card,
  visible,
  ...options
}: {
  card: StudyCardSummary;
  visible: boolean;
} & ClozeReviewOptions) => {
  if (!visible) return null;
  if (!card.clozeTargetId)
    return <p role="alert">This card needs updated review data. Reload your reviews.</p>;
  return (
    <ClozePilotReview targetId={card.clozeTargetId} cardId={card.syncId ?? card.id} {...options} />
  );
};

export default StudyRotatingCard;
