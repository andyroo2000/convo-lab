import { useEffect, useState } from 'react';
import type { JournalSegment } from './types';

const shown = new Set<string>();
function seen(key: string) {
  if (shown.has(key)) return true;
  try {
    return localStorage.getItem(key) === 'seen';
  } catch {
    return false;
  }
}

const JournalFirstResult = ({
  ownerId,
  segments,
}: {
  ownerId: string;
  segments: JournalSegment[];
}) => {
  const key = `convolab:journal-intro:${encodeURIComponent(ownerId)}`;
  const [visible, setVisible] = useState(() => !seen(key));
  useEffect(() => {
    shown.add(key);
    try {
      localStorage.setItem(key, 'seen');
    } catch {
      /* Show once in this tab if storage is unavailable. */
    }
  }, [key]);
  if (!visible) return null;
  const first = segments.find((item) => item.kind === 'correction' || item.kind === 'optional');
  return (
    <aside
      aria-label="Your first feedback"
      className="my-3 space-y-2 rounded-xl bg-stone-50 p-4 text-sm text-stone-700"
    >
      <p>
        Draft shows your original writing.{' '}
        {first && (
          <>
            Select the first highlight {first.text && <span lang="ja">「{first.text}」</span>} to
            see why.{' '}
          </>
        )}
        Optional suggestions are alternatives, not mistakes.
      </p>
      <p>
        Open Final to listen to the revised text, or reply to your tutor below. Adjust feedback for
        new entries in Tutor preferences.
      </p>
      <button type="button" onClick={() => setVisible(false)} className="underline">
        Got it
      </button>
    </aside>
  );
};
export default JournalFirstResult;
