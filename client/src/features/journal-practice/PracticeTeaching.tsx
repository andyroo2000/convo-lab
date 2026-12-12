import type { LessonIntro } from './usePracticePresentation';
import dialogueOutline from '../journal/dialogueOutline';
import JournalRuby from '../journal/JournalRuby';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import PracticeBlocks from './PracticeBlocks';
import type { PracticeTeaching as Teaching } from './types';

const PracticeTeaching = ({
  teaching,
  portraits,
  intro,
}: {
  teaching: Teaching;
  portraits: PracticePortraits;
  intro: LessonIntro;
}) => (
  <>
    <section
      className={`practice-teaching scroll-mt-[calc(4.5rem+92px)] ${dialogueOutline('teaching')}`}
    >
      <h2>
        <JournalRuby text={teaching.title} />
      </h2>
      <p className="practice-speech">
        <JournalRuby text={teaching.explanation} />
      </p>
      <PracticeBlocks blocks={teaching.examples} />
    </section>
    {intro !== 'reading' && (
      <PracticeBubble
        portraits={portraits}
        incoming={intro === 'settled' ? undefined : { reveal: intro === 'revealing' }}
      >
        <p className="practice-speech">Does that make sense so far?</p>
      </PracticeBubble>
    )}
  </>
);
export default PracticeTeaching;
