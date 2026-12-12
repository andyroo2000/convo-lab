import { AnimatePresence, motion } from 'framer-motion';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { replyTiming } from './replyTiming';

const Dots = () => (
  <motion.span
    aria-hidden="true"
    data-practice-dots
    className="absolute inset-0 flex h-[70px] w-[84px] items-center justify-center gap-[6px]"
    exit={{ opacity: 0 }}
    transition={{ duration: 0.18 }}
  >
    {[0, 1, 2].map((index) => (
      <motion.span
        key={index}
        className="h-[7px] w-[7px] rounded-full bg-[#6b84a2] [.dark_&]:bg-[#b6cde5]"
        animate={{ y: [0, -5, 0, 0], opacity: [0.58, 1, 0.58, 0.58] }}
        transition={{
          times: [0, 0.22, 0.46, 1],
          duration: 1.05,
          delay: index * 0.13,
          repeat: Infinity,
        }}
      />
    ))}
  </motion.span>
);

const TutorReply = ({
  children,
  reveal,
  className,
}: {
  children: ReactNode;
  reveal: boolean;
  className: string;
}) => {
  const body = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(70);
  useLayoutEffect(() => {
    const node = body.current;
    if (!node) return undefined;
    // A late question grows this same note bubble without replaying the typing sequence.
    const measure = () => setHeight(node.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [reveal]);
  return (
    <div className="min-w-0 flex-1 [container-type:inline-size]">
      <div
        className={`${className} !p-0 transition-[max-width] ease-out`}
        style={{ maxWidth: reveal ? '100%' : 86, transitionDuration: `${replyTiming.expansion}ms` }}
      >
        <AnimatePresence>{!reveal && <Dots />}</AnimatePresence>
        <motion.div
          className="overflow-hidden rounded-[19px]"
          initial={{ height: 70 }}
          animate={{ height }}
          transition={{ duration: replyTiming.expansion / 1000, ease: 'easeOut' }}
        >
          {reveal && (
            // Measure the final text column even while the balloon around it is expanding.
            <motion.div
              ref={body}
              className="w-[calc(100cqw-2px)] p-[26px] max-[600px]:px-4 max-[600px]:py-[18px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.36, delay: 0.12 }}
            >
              {children}
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
};
export default TutorReply;
