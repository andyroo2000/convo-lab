import { motion, type Variants } from 'framer-motion';
import type { ReactNode } from 'react';
import { replyTiming } from './replyTiming';

const Dots = () => (
  <span
    aria-hidden="true"
    data-practice-dots
    className="flex h-[70px] w-[84px] items-center justify-center gap-[6px]"
  >
    {[0, 1, 2].map((index) => (
      <motion.span
        key={index}
        className="h-[7px] w-[7px] rounded-full bg-[#6b84a2] [.dark_&]:bg-[#b6cde5]"
        animate={{ y: [0, -5, 0, 0], opacity: [0.58, 1, 0.58, 0.58] }}
        transition={{
          times: [0, 0.22, 0.46, 1],
          duration: 1.4,
          delay: index * (0.13 / 0.75),
          repeat: Infinity,
        }}
      />
    ))}
  </span>
);

const variants: Variants = {
  hidden: { opacity: 0, scale: 0.79 },
  pop: {
    opacity: [0, 1, 1],
    scale: [0.79, 1.024, 1],
    transition: {
      duration: replyTiming.pop / 1000,
      times: [0, 0.55, 1],
      ease: [0.24, 0.65, 0.36, 1],
    },
  },
  paused: { opacity: 0, scale: 0.94, transition: { duration: 0.187 } },
  settled: { opacity: 1, scale: 1, transition: { duration: 0 } },
};

interface BubbleProps {
  children: ReactNode;
  className: string;
  learner: boolean;
  fresh: boolean;
  typing: boolean;
  paused?: boolean;
}

function phase(fresh: boolean, paused?: boolean) {
  if (paused) return 'paused';
  return fresh ? 'pop' : 'settled';
}

// A new key replaces the dots with a fully laid-out message. Only the tail-anchored
// transform animates, so both speakers use the same pop regardless of text length.
const BubbleBody = ({ children, className, learner, fresh, typing, paused }: BubbleProps) => (
  <motion.div
    key={typing ? 'dots' : 'message'}
    className={typing ? `${className} !p-0` : className}
    style={{ originX: learner ? 1 : 0, originY: '38.5px' }}
    initial={fresh ? 'hidden' : false}
    variants={variants}
    animate={phase(fresh, paused)}
  >
    {typing ? <div className="h-[70px] w-[84px]">{!paused && <Dots />}</div> : children}
  </motion.div>
);
export default BubbleBody;
