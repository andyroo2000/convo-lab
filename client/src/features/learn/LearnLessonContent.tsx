import JournalRuby from '../journal/JournalRuby';
import type { JournalTutor } from '../journal/journalTutor';
import PracticeBlocks from '../journal-practice/PracticeBlocks';
import type { LessonIntro } from '../journal-practice/usePracticePresentation';
import type { LearnLesson, LearnPrompt } from './types';
import type { LearnStep } from './useLearnStepFocus';
import LearnSourceAudio from './LearnSourceAudio';
import LearnTeaching from './LearnTeaching';
import LearnTutorCard from './LearnTutorCard';

interface QuestionProps {
  session: Pick<LearnStep, 'prompt' | 'state'>;
  lesson: LearnLesson;
  tutor?: JournalTutor;
  intro?: LessonIntro;
  notes?: LessonIntro;
  historical?: boolean;
  guided?: boolean;
}

export const LearnReference = ({ lesson }: { lesson: LearnLesson }) => (
  <>
    <p className="mb-2 text-base font-medium">
      <JournalRuby text={lesson.subtitle} />
    </p>
    <p className="practice-speech">
      <JournalRuby text={lesson.reference} />
    </p>
    <p className="mt-3 text-sm text-[#596b56] [.dark_&]:text-[#badaad]">{lesson.source}</p>
  </>
);

export const WorkbookPrompt = ({
  prompt,
  tutor,
  intro,
  position,
}: Pick<QuestionProps, 'tutor' | 'intro'> & { prompt: LearnPrompt; position?: string }) => (
  <LearnTutorCard tutor={tutor} intro={intro}>
    {position && <p className="mb-3 text-sm font-medium">{position}</p>}
    {prompt.instruction && (
      <p className="practice-speech">
        <JournalRuby text={prompt.instruction} />
      </p>
    )}
    <PracticeBlocks blocks={[{ speaker: '', text: prompt.prompt, translation: '' }]} />
    <LearnSourceAudio key={prompt.id} source={prompt.sourceAudio} />
    {prompt.source && <p className="mt-3 text-sm">{prompt.source}</p>}
  </LearnTutorCard>
);

function practiceLabel(index: number, count: number, guided?: boolean) {
  return guided ? 'Practice' : `Workbook question ${index + 1} of ${count}`;
}

export const LearnQuestion = ({
  session,
  lesson,
  tutor,
  intro,
  notes,
  historical,
  guided,
}: QuestionProps) => {
  const { phase, index } = session.state;
  const { prompt } = session;
  if (phase === 'ready')
    return (
      <LearnTutorCard tutor={tutor} intro={intro}>
        <p className="practice-speech">Ready for the workbook? We’ll try one question at a time.</p>
      </LearnTutorCard>
    );
  if (phase === 'complete')
    return (
      <LearnTutorCard tutor={tutor} intro={intro}>
        <h2>You’ve finished this {lesson.exerciseCount ? 'set' : 'lesson'}.</h2>
        {!lesson.exerciseCount && (
          <p className="practice-speech">
            The workbook has no separate exercise set for this point.
          </p>
        )}
        <p className="practice-speech">
          You can revisit your feedback, ask a final question, or return to Chapter 1.
        </p>
      </LearnTutorCard>
    );
  if (!prompt) return null;
  if (phase === 'check')
    return (
      <LearnTeaching
        prompt={prompt}
        tutor={tutor}
        intro={intro}
        notes={notes}
        position={`Point ${index + 1} of ${lesson.checkCount}`}
      />
    );
  return (
    <WorkbookPrompt
      prompt={historical ? { ...prompt, sourceAudio: undefined } : prompt}
      tutor={tutor}
      intro={intro}
      position={practiceLabel(index, lesson.exerciseCount, guided)}
    />
  );
};
