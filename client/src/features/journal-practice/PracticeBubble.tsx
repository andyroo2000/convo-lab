import type { ReactNode } from 'react';
import clsx from 'clsx';
import dialogueOutline from '../journal/dialogueOutline';
import JournalAvatar from '../journal/JournalAvatar';

export interface PracticePortraits {
  tutor?: string;
  narrator?: string;
}
const PracticeBubble = ({
  speaker = 'tutor',
  portraits,
  reacted,
  children,
}: {
  speaker?: 'tutor' | 'learner';
  portraits: PracticePortraits;
  reacted?: boolean;
  children: ReactNode;
}) => (
  <div className={clsx(`practice-row practice-row--${speaker}`, reacted && '!mb-11')}>
    <div className="practice-person">
      <JournalAvatar
        src={speaker === 'tutor' ? portraits.tutor : portraits.narrator}
        alt={speaker === 'tutor' ? 'Your tutor' : 'Your selected narrator'}
        className="practice-avatar"
      />
      {speaker === 'tutor' && <span lang="ja">先生</span>}
    </div>
    <div className={clsx('practice-bubble', dialogueOutline(speaker, true), reacted && '!pb-6')}>
      {children}
    </div>
  </div>
);
export default PracticeBubble;
