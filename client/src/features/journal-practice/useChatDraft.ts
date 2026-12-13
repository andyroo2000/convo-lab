import { useState } from 'react';

// Switch drafts without replacing the focused textarea or its keyboard handlers.
export default function useChatDraft(
  key: string,
  read: (key: string) => string,
  write: (key: string, text: string) => void
) {
  const [draft, update] = useState(() => ({ key, text: read(key) }));
  if (draft.key !== key) update({ key, text: read(key) });

  function setText(text: string) {
    write(key, text);
    update({ key, text });
  }

  function clearSent(sent: string) {
    // The tutor can move to a new question before this request resolves.
    if (read(key) === sent) write(key, '');
    update((current) =>
      current.key === key && current.text === sent ? { key, text: '' } : current
    );
  }

  return { text: draft.text, setText, clearSent };
}
