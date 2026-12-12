import { useLayoutEffect, useRef, useState } from 'react';
import { stopOnInput } from './useReplyScroll';

function latestTarget(lesson: HTMLElement) {
  // The dock spacer already includes both the resized field and the software keyboard.
  return lesson.querySelector<HTMLElement>('[data-practice-space]') ?? lesson;
}

function jumpOffset(lesson: HTMLElement) {
  const target = latestTarget(lesson);
  const depth = target.getBoundingClientRect().bottom - window.innerHeight;
  if (depth < 70) return null;
  return target === lesson ? 18 : target.offsetHeight + 12;
}

function jumpToLatest(target: HTMLElement) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const align = () =>
    target.scrollIntoView({ block: 'end', behavior: reduced ? 'instant' : 'smooth' });
  align();
  if (document.fonts?.status !== 'loading') return;

  // A font swap can move the end of a long transcript below the composer.
  // Follow it once, unless the learner has taken control of scrolling.
  let stopped = false;
  const cleanup = stopOnInput(() => {
    stopped = true;
  });
  document.fonts.ready.then(() => {
    cleanup();
    if (!stopped && target.isConnected) align();
  });
}

export default function useLessonScroll() {
  const header = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [offset, setOffset] = useState<number | null>(null);

  useLayoutEffect(() => {
    const lesson = header.current?.closest('main');
    if (!lesson) return undefined;
    const sync = () => {
      setScrolled(window.scrollY > 2);
      setOffset(jumpOffset(lesson));
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(lesson);
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  function jump() {
    const lesson = header.current?.closest('main');
    if (lesson) jumpToLatest(latestTarget(lesson));
  }

  return { header, scrolled, offset, jump };
}
