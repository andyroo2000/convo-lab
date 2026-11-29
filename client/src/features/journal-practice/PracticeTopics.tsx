import { useId, useState } from 'react';
import JournalRuby from '../journal/JournalRuby';
import type { PracticeTopic } from './types';

const PracticeTopics = ({
  topics,
  busy,
  onSelect,
}: {
  topics: PracticeTopic[];
  busy: boolean;
  onSelect: (ids: string[]) => void;
}) => {
  const prefix = useId();
  const [selected, setSelected] = useState<string[]>([]);
  if (!topics.length) return <p>There aren’t any points that need practice from this entry.</p>;
  const toggle = (id: string) => {
    setSelected((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));
  };
  return (
    <div className="practice-topics">
      <fieldset disabled={busy}>
        <legend>Choose the points you’d like to work on.</legend>
        {topics.map((topic) => (
          <label htmlFor={`${prefix}-${topic.id}`} key={topic.id} className="practice-topic">
            <input
              id={`${prefix}-${topic.id}`}
              type="checkbox"
              checked={selected.includes(topic.id)}
              onChange={() => toggle(topic.id)}
            />
            <span>
              <strong>
                <JournalRuby text={topic.title} />
              </strong>
              {topic.kind === 'optional' && <small>Optional improvement</small>}
              <span>
                <JournalRuby text={topic.reason} />
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="practice-primary"
        disabled={busy || !selected.length}
        onClick={() => onSelect(selected)}
      >
        Start practice
      </button>
    </div>
  );
};
export default PracticeTopics;
