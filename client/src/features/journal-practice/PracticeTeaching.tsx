import type { LessonIntro } from './usePracticePresentation';
import JournalRuby from '../journal/JournalRuby';
import { TutorPrompt, type PracticePortraits } from './PracticeBubble';
import PracticeBlocks from './PracticeBlocks';
import type { PracticeTeaching as Teaching } from './types';

const PracticeTeaching = ({
  teaching,
  portraits,
  intro,
  notes = 'settled',
  position,
  prompt = 'Does that make sense so far?',
}: {
  teaching?: Teaching;
  portraits: PracticePortraits;
  intro: LessonIntro;
  notes?: LessonIntro;
  position?: string;
  prompt?: string;
}) => (
  <>
    <TutorPrompt portraits={portraits} intro={notes}>
      {teaching && (
        <section
          aria-label="Explanation"
          data-point-notes
          className="[&_.practice-translation]:whitespace-pre-wrap"
        >
          {position && (
            <p className="mb-1 text-sm font-medium text-[#506985] [.dark_&]:text-[#b2cfea]">
              {position}
            </p>
          )}
          <h2 className="!mb-3 !text-[28px] max-[600px]:!text-2xl">
            <JournalRuby text={teaching.title} />
          </h2>
          <p className="practice-speech">
            <JournalRuby text={teaching.explanation} />
          </p>
          <PracticeBlocks blocks={teaching.examples} />
        </section>
      )}
    </TutorPrompt>
    {teaching && (
      <TutorPrompt portraits={portraits} intro={intro}>
        <p className="practice-speech">
          <JournalRuby text={prompt} />
        </p>
      </TutorPrompt>
    )}
  </>
);
export default PracticeTeaching;
