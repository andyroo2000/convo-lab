import type { PracticeSession } from './types';

type State = PracticeSession['state'];

export default function hasNextPoint({ topicIndex, topicIds }: State) {
  return topicIndex + 1 < topicIds.length;
}

// A correct answer can open another exercise automatically. The API only allows
// skipping that exercise once a correct turn exists on this point.
export function canSkipPoint(state: State) {
  if (state.phase !== 'exercise' || !hasNextPoint(state)) return false;
  return state.turns.some((turn) => turn.kind === 'correct');
}
