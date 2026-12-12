import { useEffect, useRef, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import JournalCopyFeedback from './JournalCopyFeedback';

function closeOverflow(element: HTMLDetailsElement, restoreFocus = false) {
  if (!element.open || document.querySelector('dialog[open]')) return;
  element.removeAttribute('open');
  if (restoreFocus) element.querySelector('summary')?.focus();
}

const JournalOverflow = ({
  children,
  label = 'More journal options',
}: {
  children: ReactNode;
  label?: string;
}) => {
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    const outside = (event: PointerEvent) => {
      if (!element.contains(event.target as Node)) closeOverflow(element);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeOverflow(element, true);
    };
    const blur = (event: FocusEvent) => {
      if (event.relatedTarget && !element.contains(event.relatedTarget as Node)) {
        closeOverflow(element);
      }
    };
    element.addEventListener('focusout', blur);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      element.removeEventListener('focusout', blur);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <JournalCopyFeedback>
      <details ref={root} className="journal-overflow">
        <summary aria-label={label}>
          <Ellipsis size={22} />
        </summary>
        <div className="journal-overflow-content">{children}</div>
      </details>
    </JournalCopyFeedback>
  );
};
export default JournalOverflow;
