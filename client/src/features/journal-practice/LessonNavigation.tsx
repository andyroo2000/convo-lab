import { useId, type ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import useLessonScroll from './useLessonScroll';

interface PositionProps {
  title: string;
  index: number;
  count: number;
}
type NavLabel = { label: string; short: string };
export type LessonAction = NavLabel & {
  finish?: boolean;
  disabled?: boolean;
  hint?: string;
  onClick: () => void;
};
interface Props extends PositionProps {
  back: NavLabel & { to: string };
  forward: LessonAction;
  options: ReactNode;
  hasMessages: boolean;
}
const link =
  'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap px-1 text-[14px] font-medium text-[#356133] enabled:hover:underline max-[610px]:gap-1 max-[610px]:px-0 max-[610px]:text-xs [.dark_&]:text-[#badaad]';

const Position = ({ title, index, count }: PositionProps) => (
  <h1 className="flex min-w-0 items-center justify-center gap-2.5 !text-[22px] !leading-[1.1] tracking-[-0.01em] max-[610px]:gap-1.5 max-[610px]:!text-[17px] max-[370px]:!text-[15px]">
    <span className="whitespace-nowrap rounded-[7px] bg-[#e5efd9] px-2 py-1 font-[Inter,sans-serif] text-xs font-medium tracking-normal text-[#356133] max-[610px]:px-1 max-[610px]:text-[11px] [.dark_&]:bg-[#2b3c2b] [.dark_&]:text-[#d5e8c7]">
      {index + 1} / {count}
    </span>
    <span className="line-clamp-2 text-balance" title={title}>
      {title}
    </span>
  </h1>
);
const Progress = ({ index, count }: Pick<PositionProps, 'index' | 'count'>) => (
  <div className="mt-[7px] flex h-1 gap-1" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <span
        key={i}
        className={clsx(
          'flex-1 rounded-full',
          i <= index ? 'bg-[#659c55] [.dark_&]:bg-[#9dcb88]' : 'bg-[#dbe5d6] [.dark_&]:bg-[#465645]'
        )}
      />
    ))}
  </div>
);

const Forward = ({ action }: { action: LessonAction }) => {
  const description = useId();
  const Icon = action.finish ? Check : ArrowRight;
  return (
    <button
      type="button"
      className={link}
      aria-label={action.label}
      title={action.hint ?? action.label}
      aria-describedby={action.hint ? description : undefined}
      disabled={action.disabled}
      onClick={action.onClick}
    >
      <span className="max-[610px]:hidden">{action.label}</span>
      <span className="hidden max-[610px]:inline">{action.short}</span>
      {action.hint && (
        <span id={description} className="sr-only">
          {action.hint}
        </span>
      )}
      <Icon size={16} aria-hidden="true" />
    </button>
  );
};
const LessonNavigation = ({ title, index, count, back, forward, options, hasMessages }: Props) => {
  const { header, scrolled, offset, jump } = useLessonScroll();
  return (
    <>
      <nav
        ref={header}
        aria-label="Lesson navigation"
        className={clsx(
          'practice-navigation fixed inset-x-0 top-[4.5rem] z-[15] border-b border-[#c9d3bc] bg-[#fbf9f3] pb-[11px] pt-[5px] font-[Inter,sans-serif] transition-shadow duration-200 motion-reduce:transition-none [.dark_&]:border-[#485348] [.dark_&]:bg-[#191e1d]',
          scrolled &&
            'shadow-[0_4px_9px_-4px_#503c1b26,0_1px_2px_#442b0b06] [.dark_&]:shadow-[0_4px_9px_-4px_#0007]'
        )}
      >
        <div className="mx-auto w-[calc(100%-32px)] max-w-[936px] max-[610px]:w-[calc(100%-24px)] max-[370px]:w-[calc(100%-16px)]">
          <div className="grid h-11 grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-2 max-[610px]:grid-cols-[max-content_minmax(0,1fr)_max-content]">
            <Link
              aria-label={back.label}
              className={clsx(link, 'justify-self-start hover:underline')}
              to={back.to}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span className="max-[610px]:hidden">{back.label}</span>
              <span className="hidden max-[610px]:inline">{back.short}</span>
            </Link>
            <Position title={title} index={index} count={count} />
            <div className="flex items-center justify-self-end">
              <Forward action={forward} />
              {options}
            </div>
          </div>
          <Progress index={index} count={count} />
        </div>
      </nav>
      {offset !== null && hasMessages && (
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

export default LessonNavigation;
