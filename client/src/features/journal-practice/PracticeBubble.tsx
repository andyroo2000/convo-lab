import type { ReactNode } from 'react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { replyTiming } from './replyTiming';
import dialogueOutline from '../journal/dialogueOutline';
import JournalAvatar from '../journal/JournalAvatar';
import TutorReply from './TutorReply';
import type { LessonIntro } from './usePracticePresentation';
import type { ReplyMotion } from './useReplyMotion';

type Incoming = Pick<ReplyMotion, 'receiptId' | 'reveal'>;

export interface PracticePortraits {
  tutor?: string;
  narrator?: string;
}
function portraitLabel(speaker: string, portraits: PracticePortraits) {
  if (speaker === 'tutor') return 'Your tutor';
  return portraits.narrator ? 'Your selected narrator' : 'You';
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
      alt={portraitLabel(speaker, portraits)}
      className="practice-avatar"
    />
    {speaker === 'tutor' && <span lang="ja">先生</span>}
  </div>
);
function entrance(outgoing?: boolean, incoming?: Incoming) {
  if (outgoing) return { y: 76, scale: 0.94, opacity: 0.05 };
  return incoming ? { y: 12, scale: 1, opacity: 0 } : (false as const);
}
function rowClasses(speaker: 'tutor' | 'learner', reacted?: boolean) {
  return clsx(
    `practice-row practice-row--${speaker} max-w-[90%] max-[600px]:max-w-[94%]`,
    speaker === 'learner' && '!ml-auto',
    reacted && '!mb-11'
  );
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
  incoming?: Incoming;
  outgoing?: boolean;
  children: ReactNode;
}) => {
  const bubble = clsx(
    'practice-bubble !flex-initial w-fit [overflow-wrap:anywhere]',
    dialogueOutline(speaker, true),
    reacted && '!pb-6'
  );
  return (
    <motion.div
      className={rowClasses(speaker, reacted)}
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
export const TutorPrompt = ({
  portraits,
  intro = 'settled',
  children,
}: {
  portraits: PracticePortraits;
  intro?: LessonIntro;
  children: ReactNode;
}) => {
  if (intro === 'reading') return null;
  return (
    <PracticeBubble
      portraits={portraits}
      incoming={intro === 'settled' ? undefined : { reveal: intro === 'revealing' }}
    >
      {children}
    </PracticeBubble>
  );
};

export default PracticeBubble;
