import type { ReactNode } from 'react';
import { tutorAvatar, type JournalTutor } from '../journal/journalTutor';
import { TutorPrompt } from '../journal-practice/PracticeBubble';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';

const LearnTutorCard = ({
  children,
  tutor,
  intro,
}: {
  children: ReactNode;
  tutor?: JournalTutor;
  intro?: LessonIntro;
}) => (
  <TutorPrompt portraits={{ tutor: tutor && tutorAvatar(tutor) }} intro={intro}>
    {children}
  </TutorPrompt>
);

export default LearnTutorCard;
