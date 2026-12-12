import type { ReactNode } from 'react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import dialogueOutline from '../journal/dialogueOutline';
import JournalAvatar from '../journal/JournalAvatar';
import BubbleBody from './TutorReply';
import type { LessonIntro } from './usePracticePresentation';
import type { ReplyMotion } from './useReplyMotion';

type Incoming = Pick<ReplyMotion, 'paused' | 'reveal'>;

export interface PracticePortraits {
  tutor?: string;
  narrator?: string;
}
function portraitLabel(speaker: string, portraits: PracticePortraits) {
  if (speaker === 'tutor') return 'Your tutor';
  return portraits.narrator ? 'Your selected narrator' : 'You';
}
const Person = ({
  fresh,
  speaker,
  portraits,
}: {
  fresh: boolean;
  speaker: 'learner' | 'tutor';
  portraits: PracticePortraits;
}) => (
  <motion.div
    className="practice-person"
    initial={fresh ? { opacity: 0 } : false}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.233 }}
  >
    <JournalAvatar
      src={speaker === 'tutor' ? portraits.tutor : portraits.narrator}
      alt={portraitLabel(speaker, portraits)}
      className="practice-avatar"
    />
    {speaker === 'tutor' && <span lang="ja">先生</span>}
  </motion.div>
);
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
    <div
      className={rowClasses(speaker, reacted)}
      {...(incoming && { 'data-practice-incoming': true, 'aria-live': 'polite' as const })}
      {...(outgoing && { 'data-practice-outgoing': true })}
    >
      <Person speaker={speaker} portraits={portraits} fresh={Boolean(incoming || outgoing)} />
      <BubbleBody
        learner={speaker === 'learner'}
        className={bubble}
        fresh={Boolean(incoming || outgoing)}
        typing={Boolean(incoming && !incoming.reveal)}
        paused={incoming?.paused}
      >
        {children}
      </BubbleBody>
    </div>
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
      incoming={
        intro === 'settled'
          ? undefined
          : { reveal: intro === 'revealing', paused: intro === 'paused' }
      }
    >
      {children}
    </PracticeBubble>
  );
};

export default PracticeBubble;
