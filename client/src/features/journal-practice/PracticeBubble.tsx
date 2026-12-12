import type { ReactNode } from 'react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { replyTiming } from './replyTiming';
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
function entrance(outgoing?: boolean, incoming?: ReplyMotion) {
  if (outgoing) return { y: 76, scale: 0.94, opacity: 0.05 };
  return incoming ? { y: 12, scale: 1, opacity: 0 } : (false as const);
}
const PracticeBubble = ({
  speaker = 'tutor',
  portraits,
  reacted,
  incoming,
  outgoing,
  children,
}: {
  speaker?: 'tutor' | 'learner';
  portraits: PracticePortraits;
  reacted?: boolean;
  incoming?: ReplyMotion;
  outgoing?: boolean;
  children: ReactNode;
}) => {
  const bubble = clsx('practice-bubble', dialogueOutline(speaker, true), reacted && '!pb-6');
  return (
    <motion.div
      className={clsx(`practice-row practice-row--${speaker}`, reacted && '!mb-11')}
      {...(incoming && { 'data-practice-incoming': true, 'aria-live': 'polite' as const })}
      {...(outgoing && { 'data-practice-outgoing': true })}
      initial={entrance(outgoing, incoming)}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{
        duration: (outgoing ? replyTiming.outgoing : replyTiming.entrance) / 1000,
        delay: incoming?.receiptId ? replyTiming.reactionLead / 1000 : 0,
        ease: 'easeOut',
      }}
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
