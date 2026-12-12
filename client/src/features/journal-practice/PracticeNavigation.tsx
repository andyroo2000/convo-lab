import LessonNavigation from './LessonNavigation';
import JournalOverflow from '../journal/JournalOverflow';
import hasNextPoint, { canSkipPoint } from './practiceProgress';
import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';

type Props = {
  session: PracticeSession;
  workflow: Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'send'>;
  askTutor?: () => void;
};

const PracticeOptions = ({ session, workflow, askTutor }: Props) => {
  if (!askTutor || workflow.busy) return <span className="w-10" />;
  return (
    <JournalOverflow label="Practice options">
      <button type="button" className="journal-menu-item" onClick={askTutor}>
        Ask your tutor
      </button>
      {hasNextPoint(session.state) && (
        <button
          type="button"
          className="journal-menu-item"
          onClick={() => workflow.send('finish').catch(() => undefined)}
        >
          Finish for now
        </button>
      )}
    </JournalOverflow>
  );
};

function topicTitle({ state }: PracticeSession) {
  const { topics, topicIds, topicIndex, lesson } = state;
  const selected = topics.find((topic) => topic.id === topicIds[topicIndex]);
  return selected?.title ?? lesson?.teaching.title ?? 'Exercises';
}
const PracticeNavigation = (props: Props) => {
  const { session, workflow, askTutor } = props;
  const { topicIndex, topicIds } = session.state;
  const more = hasNextPoint(session.state);
  const unavailable = more && !canSkipPoint(session.state);
  return (
    <LessonNavigation
      title={topicTitle(session)}
      index={topicIndex}
      count={topicIds.length}
      back={{ label: 'Back to entry', short: 'Entry', to: `/app/journal/${session.entryId}` }}
      forward={{
        label: more ? 'Next point' : 'Finish practice',
        short: more ? 'Next' : 'Finish',
        finish: !more,
        disabled: !askTutor || workflow.busy || unavailable,
        hint: unavailable ? 'Answer a question to unlock the next point' : undefined,
        onClick: () => workflow.send(more ? 'next' : 'finish').catch(() => undefined),
      }}
      options={<PracticeOptions {...props} />}
      hasMessages={session.state.turns.length > 1}
    />
  );
};
export default PracticeNavigation;
