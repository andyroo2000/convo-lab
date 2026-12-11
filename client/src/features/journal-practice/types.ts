import type { JournalSegment } from '../journal/types';

export interface PracticeBlock {
  speaker: string;
  text: string;
  translation: string;
}
export interface PracticeTopic {
  id: string;
  title: string;
  kind: 'correction' | 'optional';
  reason: string;
}
export interface PracticeTeaching {
  title: string;
  explanation: string;
  examples: PracticeBlock[];
}
export interface PracticeTurn {
  id: string;
  role: 'tutor' | 'learner';
  kind: string;
  text: string;
  reinforcement?: string;
  blocks: PracticeBlock[];
  segments: JournalSegment[];
}
export interface PracticeSession {
  id: string;
  entryId: string;
  analysisId: string;
  replyRevision: number;
  version: number;
  busy: boolean;
  error: string | null;
  pendingText: string | null;
  state: {
    phase: 'topics' | 'explanation' | 'exercise' | 'feedback' | 'complete';
    topics: PracticeTopic[];
    topicsReady: boolean;
    topicIds: string[];
    topicIndex: number;
    lesson: {
      teaching: PracticeTeaching;
      exercise: { format: string; instruction: string; blocks: PracticeBlock[] };
    } | null;
    turns: PracticeTurn[];
  };
}
export type PracticeAction =
  | 'select'
  | 'ready'
  | 'answer'
  | 'message'
  | 'another'
  | 'next'
  | 'finish'
  | 'restart';
export interface PracticeRequest {
  requestId: string;
  expectedVersion: number;
  action: PracticeAction;
  text?: string;
  topicIds?: string[];
}
