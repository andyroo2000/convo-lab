import { useEffect, useLayoutEffect, useRef } from 'react';
import type useReplyMotion from './useReplyMotion';
import type { PracticeTurn } from './types';

type Reply = ReturnType<typeof useReplyMotion>;

function visibleTop() {
  const header = document.querySelector('.journal-topbar');
  return (header?.getBoundingClientRect().bottom ?? 72) + 20;
}

function targetOffset(root: HTMLElement) {
  const incoming = root.querySelector('[data-practice-incoming]');
  const previous = incoming?.previousElementSibling;
  const answer = previous?.classList.contains('practice-row--learner') ? previous : null;
  const anchor = answer ?? incoming;
  if (!anchor) return 0;
  const offset = anchor.getBoundingClientRect().top - visibleTop();
  if (!answer) return offset;
  // For long answers keep the reaction and beginning of the reply in the same viewport.
  const tail = answer.getBoundingClientRect().bottom - window.innerHeight * 0.4;
  return Math.max(offset, tail, 0);
}

function ease(progress: number) {
  return (1 - Math.cos(Math.PI * progress)) / 2;
}

function typingOffset(root: HTMLElement) {
  const incoming = root.querySelector('[data-practice-incoming]');
  if (!incoming) return 0;
  const bounds = incoming.getBoundingClientRect();
  // When Enter submits a long answer the dots can otherwise be below the fold.
  const below = bounds.bottom + 16 - window.innerHeight;
  if (below > 0) return below;
  return Math.min(0, bounds.top - visibleTop());
}

function glide(offset: number, stopped: () => boolean) {
  if (Math.abs(offset) < 1) return undefined;
  const start = performance.now();
  const y = window.scrollY;
  let frame: number;
  function move(now: number) {
    if (stopped()) return;
    const progress = Math.min(1, Math.max(0, (now - start) / 310));
    window.scrollTo({
      top: y + offset * ease(progress),
      behavior: 'instant',
    });
    if (progress < 1) frame = requestAnimationFrame(move);
  }
  frame = requestAnimationFrame(move);
  return () => cancelAnimationFrame(frame);
}

function closeControlGap(root: HTMLElement, answerY?: number) {
  if (answerY === undefined) return undefined;
  const rows = root.querySelectorAll<HTMLElement>('.practice-transcript .practice-row--learner');
  const row = rows[rows.length - 1];
  if (!row?.animate) return undefined;
  const gap = answerY - row.getBoundingClientRect().top;
  if (gap < 1) return undefined;
  const margin = parseFloat(getComputedStyle(row).marginTop);
  return row.animate([{ marginTop: `${margin + gap}px` }, { marginTop: `${margin}px` }], {
    duration: 210,
    easing: 'ease-out',
  });
}

function stopOnInput(stop: () => void) {
  const events = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
  events.forEach((event) => window.addEventListener(event, stop, { passive: true }));
  return () => events.forEach((event) => window.removeEventListener(event, stop));
}

function reserve(root: HTMLElement, request: NonNullable<Reply['request']>, stop: () => void) {
  // Reserve the outgoing composer's space so replacing it cannot clamp the scroll position.
  const { style } = root;
  style.minHeight = `${request.height}px`;
  style.overflowAnchor = 'none';
  const gap = closeControlGap(root, request.answerY);
  const removeListeners = stopOnInput(stop);
  return () => {
    removeListeners();
    gap?.cancel();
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

function useLiveScroll(reply: Reply) {
  const { end, motion } = reply;
  const stopped = useScrollGuard(reply);
  useLayoutEffect(() => {
    const root = end.current?.parentElement;
    if (!reply.request || !root) return undefined;
    const offset = motion?.reveal ? targetOffset(root) : typingOffset(root);
    return glide(offset, () => stopped.current);
  }, [reply.request, motion?.reveal, motion?.latestId, end, stopped]);
}

function lastReceipt(turns: PracticeTurn[]) {
  const latest = turns[turns.length - 1];
  const receipt = latest?.kind === 'question' ? turns[turns.length - 2] : latest;
  return receipt?.kind === 'correct' ? receipt.id : undefined;
}

export default function useReplyScroll(turns: PracticeTurn[], reply: Reply) {
  useLiveScroll(reply);
  const { end, request } = reply;
  const receiptId = lastReceipt(turns);
  const handled = useRef<PracticeTurn[]>();
  useEffect(() => {
    if (handled.current === turns) return;
    handled.current = turns;
    if (request) return;
    if (receiptId) document.getElementById(receiptId)?.scrollIntoView({ block: 'start' });
    else if (turns.length) end.current?.scrollIntoView({ block: 'nearest' });
  }, [turns, receiptId, end, request]);
}
