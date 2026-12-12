import { useEffect, useLayoutEffect, useRef } from 'react';
import type useReplyMotion from './useReplyMotion';
import { replyTiming } from './replyTiming';
import type { PracticeTurn } from './types';

type Reply = Pick<ReturnType<typeof useReplyMotion>, 'request' | 'motion' | 'end'>;

export function visibleTop() {
  const header =
    document.querySelector('.practice-navigation') ?? document.querySelector('.journal-topbar');
  return (header?.getBoundingClientRect().bottom ?? 72) + 20;
}

function targetOffset(root: HTMLElement) {
  const incoming = root.querySelector('[data-practice-incoming]');
  if (!incoming) return 0;
  const previous = incoming.previousElementSibling;
  const answer = previous?.classList.contains('practice-row--learner') ? previous : null;
  const anchor = answer ?? incoming;
  const offset = anchor.getBoundingClientRect().top - visibleTop();
  if (!answer) return offset;
  // For long answers keep the reaction and beginning of the reply in the same viewport.
  const tail = answer.getBoundingClientRect().bottom - window.innerHeight * 0.4;
  return Math.max(offset, tail, 0);
}

function ease(progress: number) {
  return (1 - Math.cos(Math.PI * progress)) / 2;
}

export function dockTop(root: HTMLElement) {
  return root.querySelector('.practice-dock')?.getBoundingClientRect().top ?? window.innerHeight;
}

function outgoingOffset(root: HTMLElement) {
  const log = Array.from(root.querySelectorAll('.practice-transcript')).at(-1);
  const bottom = log?.getBoundingClientRect().bottom ?? 0;
  return Math.max(0, bottom + 40 - dockTop(root));
}

function typingOffset(root: HTMLElement) {
  const incoming = root.querySelector('[data-practice-incoming]');
  if (!incoming) return 0;
  const bounds = incoming.getBoundingClientRect();
  // When Enter submits a long answer the dots can otherwise be below the fold.
  const below = bounds.bottom + 16 - dockTop(root);
  if (below > 0) return below;
  return Math.min(0, bounds.top - visibleTop());
}

export function glide(offset: number, stopped: () => boolean, duration: number) {
  if (Math.abs(offset) < 1) return undefined;
  const start = performance.now();
  const y = window.scrollY;
  let frame: number;
  function move(now: number) {
    if (stopped()) return;
    const progress = Math.min(1, Math.max(0, (now - start) / duration));
    window.scrollTo({
      top: y + offset * ease(progress),
      behavior: 'instant',
    });
    if (progress < 1) frame = requestAnimationFrame(move);
  }
  frame = requestAnimationFrame(move);
  return () => cancelAnimationFrame(frame);
}

export function stopOnInput(stop: () => void) {
  // A local Enter can mount this listener before the same event reaches window's
  // bubble phase. Watch future gestures in capture and only count scrolling keys.
  const gestures = ['wheel', 'touchmove', 'pointerdown'];
  const options = { passive: true, capture: true };
  const scrollKeys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
  function key(event: KeyboardEvent) {
    if (scrollKeys.includes(event.key)) stop();
  }
  gestures.forEach((event) => window.addEventListener(event, stop, options));
  window.addEventListener('keydown', key, options);
  return () => {
    gestures.forEach((event) => window.removeEventListener(event, stop, options));
    window.removeEventListener('keydown', key, options);
  };
}

function reserve(root: HTMLElement, request: NonNullable<Reply['request']>, stop: () => void) {
  // Reserve the outgoing composer's space so replacing it cannot clamp the scroll position.
  const { style } = root;
  style.minHeight = `${request.height}px`;
  style.overflowAnchor = 'none';
  const removeListeners = stopOnInput(stop);
  return () => {
    removeListeners();
    style.minHeight = '';
    style.overflowAnchor = '';
  };
}

function useScrollGuard({ request, end }: Reply) {
  const stopped = useRef(false);
  useLayoutEffect(() => {
    const root = end.current?.parentElement;
    if (!request || !root) return undefined;
    stopped.current = false;
    return reserve(root, request, () => {
      stopped.current = true;
    });
  }, [request, end]);
  return stopped;
}

function scrollStep(root: HTMLElement, stop: () => boolean, outgoing: boolean, reveal?: boolean) {
  if (outgoing) return glide(outgoingOffset(root), stop, replyTiming.pop);
  if (reveal) return glide(targetOffset(root), stop, replyTiming.pop);
  return glide(typingOffset(root), stop, replyTiming.pop);
}

export function useLiveScroll(reply: Reply) {
  const { end, motion } = reply;
  const stopped = useScrollGuard(reply);
  const { reveal, started, outgoing: sent, latestId } = motion ?? {};
  const outgoing = Boolean(sent);
  const replyId = reveal ? latestId : undefined;
  useLayoutEffect(() => {
    const root = end.current?.parentElement;
    if (!reply.request || !root) return undefined;
    if (!outgoing && !started) return undefined;
    return scrollStep(root, () => stopped.current, outgoing, reveal);
  }, [reply.request, outgoing, started, reveal, replyId, end, stopped]);
}

function lastReceipt(turns: PracticeTurn[]) {
  const latest = turns[turns.length - 1];
  const receipt = latest?.kind === 'question' ? turns[turns.length - 2] : latest;
  return receipt?.kind === 'correct' ? receipt.id : undefined;
}

function scrollToEnd(anchor: HTMLElement | null) {
  const spacer = anchor?.parentElement?.querySelector('[data-practice-space]');
  (spacer ?? anchor)?.scrollIntoView?.({ block: 'nearest' });
}

// Keep the first line of a long reply visible even with the keyboard open.
export function showStaticReply(anchor: HTMLElement | null) {
  const root = anchor?.parentElement;
  if (!root) return;
  const active = Array.from(root.querySelectorAll('.practice-transcript')).at(-1);
  const latest = active?.querySelector('article:last-child .practice-row--tutor');
  const bounds = latest?.getBoundingClientRect();
  if (bounds && bounds.height > dockTop(root) - visibleTop()) {
    window.scrollBy({ top: bounds.top - visibleTop(), behavior: 'instant' });
    return;
  }
  scrollToEnd(anchor);
}

function useConversationPosition(empty: boolean, end: Reply['end'], message: boolean) {
  // A cached workspace mounts without a loading screen to reset the entry's scroll.
  useLayoutEffect(() => {
    if (empty && window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [empty]);
  // Opening the tutor menu can scroll the transcript back to the header.
  useLayoutEffect(() => {
    if (message) scrollToEnd(end.current);
  }, [message, end]);
}

export default function useReplyScroll(
  turns: PracticeTurn[],
  reply: Reply,
  message = false,
  resetScroll = false
) {
  useLiveScroll(reply);
  const { end, request } = reply;
  useConversationPosition(resetScroll, end, message);
  const receiptId = lastReceipt(turns);
  const handled = useRef<PracticeTurn[]>();
  useEffect(() => {
    if (handled.current === turns) return;
    handled.current = turns;
    if (request) return;
    if (receiptId) document.getElementById(receiptId)?.scrollIntoView({ block: 'start' });
    else if (turns.length) scrollToEnd(end.current);
  }, [turns, receiptId, end, request]);
}
