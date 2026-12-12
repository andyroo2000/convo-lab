import { useEffect, useRef } from 'react';
import dialogueOutline from '../journal/dialogueOutline';
import JournalAvatar from '../journal/JournalAvatar';
import JournalThinkingOrnament, { ThinkingDots } from '../journal/JournalThinkingOrnament';

const PracticePreparing = ({ avatar, finding }: { avatar?: string; finding?: boolean }) => {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  return (
    <div
      ref={panel}
      role="status"
      className={`my-7 flex scroll-mt-28 flex-col items-center rounded-2xl border bg-[#fffdf6] px-4 py-9 text-center text-[#542006] sm:py-12 [.dark_&]:bg-[#242a29] [.dark_&]:text-[#ecdfcf] [.dark_&>div]:invert ${dialogueOutline('tutor')}`}
    >
      <JournalThinkingOrnament />
      <JournalAvatar
        src={avatar}
        className="mb-5 mt-7 h-20 w-20 rounded-full bg-white object-contain"
      />
      <p lang="ja" className="text-balance text-lg leading-relaxed sm:text-[21px]">
        {finding ? '練習するポイントを探しています。' : '練習問題を作っています。'}
      </p>
      <p className="practice-speech text-balance !text-xl">
        {finding ? 'Finding points to practice…' : 'Your tutor is preparing your practice…'}
      </p>
      <ThinkingDots />
    </div>
  );
};

export default PracticePreparing;
