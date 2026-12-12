import { ArrowDown, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import JournalOverflow from '../journal/JournalOverflow';
import hasNextPoint, { canSkipPoint } from './practiceProgress';
import useLessonScroll from './useLessonScroll';
import type usePracticeSession from './usePracticeSession';
import type { PracticeSession } from './types';

type Props = {
  session: PracticeSession;
  workflow: Pick<ReturnType<typeof usePracticeSession>, 'busy' | 'send'>;
  askTutor?: () => void;
};

const link =
  'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap px-1 text-[14px] font-medium text-[#356133] enabled:hover:underline max-[610px]:gap-1 max-[610px]:px-0 max-[610px]:text-xs [.dark_&]:text-[#badaad]';

const Position = ({ state }: { state: PracticeSession['state'] }) => {
  const { topics, topicIds, topicIndex, lesson } = state;
  const selected = topics.find((topic) => topic.id === topicIds[topicIndex]);
  const title = selected?.title ?? lesson?.teaching.title ?? 'Exercises';
  return (
    <h1 className="flex min-w-0 items-center justify-center gap-2.5 !text-[22px] !leading-[1.1] tracking-[-0.01em] max-[610px]:gap-1.5 max-[610px]:!text-[17px] max-[370px]:!text-[15px]">
      <span className="whitespace-nowrap rounded-[7px] bg-[#e5efd9] px-2 py-1 font-[Inter,sans-serif] text-xs font-medium tracking-normal text-[#356133] max-[610px]:px-1 max-[610px]:text-[11px] [.dark_&]:bg-[#2b3c2b] [.dark_&]:text-[#d5e8c7]">
        {topicIndex + 1} / {topicIds.length}
      </span>
      <span className="line-clamp-2 text-balance" title={title}>
        {title}
      </span>
    </h1>
  );
};

const Progress = ({ state }: { state: PracticeSession['state'] }) => (
  <div className="mt-[7px] flex h-1 gap-1" aria-hidden="true">
    {state.topicIds.map((id, i) => (
      <span
        key={id}
        className={clsx(
          'flex-1 rounded-full',
          i <= state.topicIndex
            ? 'bg-[#659c55] [.dark_&]:bg-[#9dcb88]'
            : 'bg-[#dbe5d6] [.dark_&]:bg-[#465645]'
        )}
      />
    ))}
  </div>
);

const next = { label: 'Next point', short: 'Next', action: 'next', Icon: ArrowRight } as const;
const finish = {
  label: 'Finish practice',
  short: 'Finish',
  action: 'finish',
  Icon: Check,
} as const;

const PracticeOptions = ({ session, workflow, askTutor }: Props) => {
  if (!askTutor || workflow.busy) return <span className="w-10" />;
  return (
    <JournalOverflow label="Practice options">
      <button type="button" className="journal-menu-item" onClick={askTutor}>
        Ask your tutor
      </button>
      {hasNextPoint(session.state) && (
        <button
          type="button"
          className="journal-menu-item"
          onClick={() => workflow.send('finish').catch(() => undefined)}
        >
          Finish for now
        </button>
      )}
    </JournalOverflow>
  );
};

const Forward = ({ session, workflow, askTutor }: Props) => {
  const more = hasNextPoint(session.state);
  const { label, short, action, Icon } = more ? next : finish;
  const locked = !askTutor || workflow.busy;
  const unavailable = more && !canSkipPoint(session.state);
  return (
    <div className="flex items-center justify-self-end">
      <button
        type="button"
        className={link}
        aria-label={label}
        title={unavailable ? 'Answer a question to unlock the next point' : label}
        disabled={locked || unavailable}
        onClick={() => workflow.send(action).catch(() => undefined)}
      >
        <span className="max-[610px]:hidden">{label}</span>
        <span className="hidden max-[610px]:inline">{short}</span>
        <Icon size={16} aria-hidden="true" />
      </button>
      <PracticeOptions session={session} workflow={workflow} askTutor={askTutor} />
    </div>
  );
};

const PracticeNavigation = (props: Props) => {
  const { session } = props;
  const { header, scrolled, offset, jump } = useLessonScroll();
  return (
    <>
      <nav
        ref={header}
        aria-label="Lesson navigation"
        className={clsx(
          'practice-navigation fixed inset-x-0 top-[4.5rem] z-10 border-b border-[#c9d3bc] bg-[#fbf9f3] pb-[11px] pt-[5px] font-[Inter,sans-serif] transition-shadow duration-200 motion-reduce:transition-none [.dark_&]:border-[#485348] [.dark_&]:bg-[#191e1d]',
          scrolled &&
            'shadow-[0_4px_9px_-4px_#503c1b26,0_1px_2px_#442b0b06] [.dark_&]:shadow-[0_4px_9px_-4px_#0007]'
        )}
      >
        <div className="mx-auto w-[calc(100%-32px)] max-w-[936px] max-[610px]:w-[calc(100%-24px)] max-[370px]:w-[calc(100%-16px)]">
          <div className="grid h-11 grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-2 max-[610px]:grid-cols-[max-content_minmax(0,1fr)_max-content]">
            <Link
              aria-label="Back to entry"
              className={clsx(link, 'justify-self-start hover:underline')}
              to={`/app/journal/${session.entryId}`}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span className="max-[610px]:hidden">Back to entry</span>
              <span className="hidden max-[610px]:inline">Entry</span>
            </Link>
            <Position state={session.state} />
            <Forward {...props} />
          </div>
          <Progress state={session.state} />
        </div>
      </nav>
      {offset !== null && session.state.turns.length > 1 && (
        <button
          type="button"
          className="fixed left-1/2 z-10 inline-flex min-h-10 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#b4c9a6] bg-[#fffef6] px-[15px] font-[Inter,sans-serif] text-[13px] font-medium text-[#335e2c] shadow-[0_3px_10px_#2b461f1c] hover:bg-[#edf3e5] [.dark_&]:border-[#718869] [.dark_&]:bg-[#242a29] [.dark_&]:text-[#d5e8c7]"
          style={{ bottom: offset }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={jump}
        >
          <ArrowDown size={16} aria-hidden="true" /> Latest message
        </button>
      )}
    </>
  );
};

export default PracticeNavigation;
