import { useLayoutEffect, useRef, type RefObject } from 'react';
import { dockTop, glide, stopOnInput, visibleTop } from './useReplyScroll';
import { replyTiming } from './replyTiming';

function measure(block: HTMLElement, start?: HTMLElement | null) {
  const { bottom } = block.getBoundingClientRect();
  const root = block.closest<HTMLElement>('.journal-practice') ?? block;
  const below = bottom + 20 - dockTop(root);
  // Follow the dots and the growing message, but never scroll the beginning
  // of a long explanation under the pinned header.
  const notes = block.querySelector('[data-point-notes]')?.closest('.practice-row');
  const anchor = start ?? notes ?? block.querySelector('.practice-row:last-child') ?? block;
  const cap = anchor.getBoundingClientRect().top - visibleTop();
  return Math.max(0, Math.min(below, cap));
}

function followBlock(block: HTMLElement, start?: HTMLElement | null) {
  // Native anchoring can pull the notes behind the header as the question grows.
  const root = block.closest<HTMLElement>('.journal-practice') ?? block;
  const previousAnchor = root.style.overflowAnchor;
  root.style.overflowAnchor = 'none';
  let stopped = false;
  const cleanup = stopOnInput(() => {
    stopped = true;
  });
  const cancel = glide(measure(block, start), () => stopped, replyTiming.pop);
  let initial = block.offsetHeight;
  const observer = new ResizeObserver(() => {
    if (stopped || initial === block.offsetHeight) return;
    initial = block.offsetHeight;
    const offset = measure(block, start);
    if (offset > 0) window.scrollBy({ top: offset, behavior: 'instant' });
  });
  observer.observe(block);
  return () => {
    cleanup();
    cancel?.();
    observer.disconnect();
    root.style.overflowAnchor = previousAnchor;
  };
}

export default function usePointScroll(
  key: string | number | null,
  busy: boolean,
  start?: RefObject<HTMLElement>
) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef<typeof key>();
  useLayoutEffect(() => {
    const block = ref.current;
    const last = previous.current;
    previous.current = key;
    if (!block || key === null) return undefined;
    if (busy) return followBlock(block, start?.current);
    if (last !== key)
      (start?.current ?? block).scrollIntoView?.({ block: 'start', behavior: 'instant' });
    return undefined;
  }, [key, busy, start]);
  return ref;
}
