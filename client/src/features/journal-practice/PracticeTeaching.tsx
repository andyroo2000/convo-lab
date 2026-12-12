import dialogueOutline from '../journal/dialogueOutline';
import JournalRuby from '../journal/JournalRuby';
import PracticeBubble, { type PracticePortraits } from './PracticeBubble';
import PracticeBlocks from './PracticeBlocks';
import type { PracticeTeaching as Teaching } from './types';

const PracticeTeaching = ({
  teaching,
  portraits,
}: {
  teaching: Teaching;
  portraits: PracticePortraits;
}) => (
  <>
    <section className={`practice-teaching ${dialogueOutline('teaching')}`}>
      <h2>
        <JournalRuby text={teaching.title} />
      </h2>
      <p className="practice-speech">
        <JournalRuby text={teaching.explanation} />
      </p>
      <PracticeBlocks blocks={teaching.examples} />
    </section>
    <PracticeBubble portraits={portraits}>
      <p className="practice-speech">Does that make sense so far?</p>
    </PracticeBubble>
  </>
);
export default PracticeTeaching;
