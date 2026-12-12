import type { PracticeSession } from './types';

type Point = Pick<PracticeSession['state'], 'topicIndex' | 'lesson' | 'turns'>;
export type Conversation = PracticeSession & { history?: Point[] };

function sameRun(previous: Conversation, next: PracticeSession) {
  const before = previous.state;
  const after = next.state;
  return (
    previous.id === next.id &&
    previous.analysisId === next.analysisId &&
    previous.replyRevision === next.replyRevision &&
    after.phase !== 'topics' &&
    before.phase !== 'topics' &&
    before.topicIndex <= after.topicIndex &&
    before.topicIds.length === after.topicIds.length &&
    before.topicIds.every((id, index) => id === after.topicIds[index])
  );
}

// The API replaces the lesson and turns as soon as it queues the next point.
// Keep earlier points in this session's query cache only, outside the graded state.
export default function continuePractice(
  previous: Conversation | undefined,
  next: PracticeSession
): Conversation {
  if (!previous) return next;
  if (previous.version > next.version) return previous;
  if (!sameRun(previous, next)) return next;
  const { topicIndex, lesson, turns } = previous.state;
  const history = previous.history ?? [];
  const hasContent = lesson || turns.length;
  if (topicIndex < next.state.topicIndex && hasContent) {
    return { ...next, history: [...history, { topicIndex, lesson, turns }] };
  }
  return history.length ? { ...next, history } : next;
}
