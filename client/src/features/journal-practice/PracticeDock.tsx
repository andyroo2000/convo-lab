import { useLayoutEffect, useRef, type ReactNode } from 'react';

// Keep the last reply readable above the composer, including mobile keyboards
// which resize only the visual viewport rather than the full document.
function placeDock(dock: HTMLElement, space: HTMLElement) {
  const viewport = window.visualViewport;
  const inset = viewport
    ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    : 0;
  const next = dock.offsetHeight + inset;
  const previous = space.offsetHeight;
  const bounds = space.getBoundingClientRect();
  const pinned = bounds.bottom <= window.innerHeight + 2;
  const overlap = bounds.top + next - window.innerHeight;
  dock.style.setProperty('bottom', `${inset}px`);
  space.style.setProperty('height', `${next}px`);
  const grew = next > previous && previous > 0;
  if (overlap <= 0) return;
  if (pinned && grew) {
    window.scrollBy({ top: overlap, behavior: 'instant' });
  }
}

const PracticeDock = ({ children }: { children: ReactNode }) => {
  const space = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = dock.current;
    const spacer = space.current;
    if (!node || !spacer) return undefined;
    const resize = () => placeDock(node, spacer);
    resize();
    // Updating the spacer resizes the observed lesson. Perform that write outside
    // the dock's ResizeObserver delivery to avoid a nested resize loop.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resize);
    });
    observer.observe(node);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, []);
  return (
    <>
      <div ref={space} data-practice-space aria-hidden="true" />
      <div
        ref={dock}
        className="practice-dock fixed inset-x-0 bottom-0 z-10 min-h-[79px] bg-[#fbf9f3] pb-[env(safe-area-inset-bottom)] max-h-[min(66dvh,360px)] overflow-y-auto empty:pointer-events-none empty:invisible [.dark_&]:bg-[#191e1d]"
      >
        {children}
      </div>
    </>
  );
};
export default PracticeDock;
