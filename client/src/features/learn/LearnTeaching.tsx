import { tutorAvatar, type JournalTutor } from '../journal/journalTutor';
import JournalRuby from '../journal/JournalRuby';
import PracticeTeaching from '../journal-practice/PracticeTeaching';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';
import LearnTutorCard from './LearnTutorCard';
import type { LearnPrompt } from './types';

const LearnTeaching = ({
  prompt,
  tutor,
  intro = 'settled',
  notes,
  position,
}: {
  prompt: LearnPrompt;
  tutor?: JournalTutor;
  intro?: LessonIntro;
  notes?: LessonIntro;
  position: string;
}) => {
  if (!prompt.teaching)
    return (
      <LearnTutorCard tutor={tutor} intro={intro}>
        <p className="practice-speech">
          <JournalRuby text={prompt.prompt} />
        </p>
      </LearnTutorCard>
    );

  const { title, explanation, example } = prompt.teaching;
  const examples = [{ speaker: '', text: example.japanese, translation: example.english }];
  return (
    <PracticeTeaching
      teaching={{ title, explanation, examples }}
      prompt={prompt.prompt}
      portraits={{ tutor: tutor && tutorAvatar(tutor) }}
      intro={intro}
      notes={notes}
      position={position}
    />
  );
};

export default LearnTeaching;
