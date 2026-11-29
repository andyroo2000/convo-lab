import type { ReactNode } from 'react';
import JournalAvatar from '../journal/JournalAvatar';

export interface PracticePortraits {
  tutor?: string;
  narrator?: string;
}
const PracticeBubble = ({
  speaker = 'tutor',
  portraits,
  children,
}: {
  speaker?: 'tutor' | 'learner';
  portraits: PracticePortraits;
  children: ReactNode;
}) => (
  <div className={`practice-row practice-row--${speaker}`}>
    <div className="practice-person">
      <JournalAvatar
        src={speaker === 'tutor' ? portraits.tutor : portraits.narrator}
        alt={speaker === 'tutor' ? 'Your tutor' : 'Your selected narrator'}
        className="practice-avatar"
      />
      {speaker === 'tutor' && <span lang="ja">先生</span>}
    </div>
    <div className="practice-bubble">{children}</div>
  </div>
);
export default PracticeBubble;
