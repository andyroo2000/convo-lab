import type { LessonIntro } from './usePracticePresentation';
import dialogueOutline from '../journal/dialogueOutline';
import JournalRuby from '../journal/JournalRuby';
import { TutorPrompt, type PracticePortraits } from './PracticeBubble';
import PracticeBlocks from './PracticeBlocks';
import type { PracticeTeaching as Teaching } from './types';

const PracticeTeaching = ({
  teaching,
  portraits,
  intro,
  prompt = 'Does that make sense so far?',
}: {
  teaching: Teaching;
  portraits: PracticePortraits;
  intro: LessonIntro;
  prompt?: string;
}) => (
  <>
    <section
      aria-label="Explanation"
      className={`practice-teaching scroll-mt-[calc(4.5rem+92px)] [&_.practice-translation]:whitespace-pre-wrap ${dialogueOutline('teaching')}`}
    >
      <h2>
        <JournalRuby text={teaching.title} />
      </h2>
      <p className="practice-speech">
        <JournalRuby text={teaching.explanation} />
      </p>
      <PracticeBlocks blocks={teaching.examples} />
    </section>
    <TutorPrompt portraits={portraits} intro={intro}>
      <p className="practice-speech">
        <JournalRuby text={prompt} />
      </p>
    </TutorPrompt>
  </>
);
export default PracticeTeaching;
