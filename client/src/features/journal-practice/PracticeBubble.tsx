import type { ReactNode } from 'react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import dialogueOutline from '../journal/dialogueOutline';
import JournalAvatar from '../journal/JournalAvatar';
import TutorReply from './TutorReply';
import type { ReplyMotion } from './useReplyMotion';

export interface PracticePortraits {
  tutor?: string;
  narrator?: string;
}
const Person = ({
  speaker,
  portraits,
}: {
  speaker: 'learner' | 'tutor';
  portraits: PracticePortraits;
}) => (
  <div className="practice-person">
    <JournalAvatar
      src={speaker === 'tutor' ? portraits.tutor : portraits.narrator}
      alt={speaker === 'tutor' ? 'Your tutor' : 'Your selected narrator'}
      className="practice-avatar"
    />
    {speaker === 'tutor' && <span lang="ja">先生</span>}
  </div>
);
const PracticeBubble = ({
  speaker = 'tutor',
  portraits,
  reacted,
  incoming,
  children,
}: {
  speaker?: 'tutor' | 'learner';
  portraits: PracticePortraits;
  reacted?: boolean;
  incoming?: ReplyMotion;
  children: ReactNode;
}) => {
  const bubble = clsx('practice-bubble', dialogueOutline(speaker, true), reacted && '!pb-6');
  return (
    <motion.div
      className={clsx(`practice-row practice-row--${speaker}`, reacted && '!mb-11')}
      data-practice-incoming={incoming ? true : undefined}
      aria-live={incoming ? 'polite' : undefined}
      initial={incoming ? { y: 12, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.18, delay: incoming?.receiptId ? 0.21 : 0, ease: 'easeOut' }}
    >
      <Person speaker={speaker} portraits={portraits} />
      {incoming ? (
        <TutorReply reveal={incoming.reveal} className={bubble}>
          {children}
        </TutorReply>
      ) : (
        <div className={bubble}>{children}</div>
      )}
    </motion.div>
  );
};
export default PracticeBubble;
