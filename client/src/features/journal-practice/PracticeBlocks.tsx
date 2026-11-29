import JournalRuby from '../journal/JournalRuby';
import type { PracticeBlock } from './types';

const PracticeBlocks = ({ blocks }: { blocks: PracticeBlock[] }) => {
  if (!blocks.length) return null;
  return (
    <div className="practice-examples">
      {blocks.map((block) => (
        <div
          className="practice-example"
          key={`${block.speaker}:${block.text}:${block.translation}`}
        >
          <p className="practice-japanese" lang="ja">
            {block.speaker && (
              <>
                <JournalRuby text={block.speaker} />：{' '}
              </>
            )}
            <JournalRuby text={block.text} />
          </p>
          {block.translation && (
            <p className="practice-translation">
              <JournalRuby text={block.translation} />
            </p>
          )}
        </div>
      ))}
    </div>
  );
};
export default PracticeBlocks;
