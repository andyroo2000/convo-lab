import { TutorPrompt, type PracticePortraits } from './PracticeBubble';
import type { LessonIntro } from './usePracticePresentation';

const PointBridge = ({
  portraits,
  intro,
}: {
  portraits: PracticePortraits;
  intro?: LessonIntro;
}) => (
  <TutorPrompt portraits={portraits} intro={intro}>
    <p className="practice-speech">Nice, let’s take a look at the next point.</p>
  </TutorPrompt>
);

export default PointBridge;
