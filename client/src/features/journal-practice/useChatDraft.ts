import { useState } from 'react';

// Switch drafts without replacing the focused textarea or its keyboard handlers.
export default function useChatDraft(
  key: string,
  read: (key: string) => string,
  write: (key: string, text: string) => void,
  revision?: string
) {
  // A successful retry can clear the stored answer without changing the question.
  const load = () => ({ key, revision, text: read(key) });
  const [draft, update] = useState(load);
  if (draft.key !== key || draft.revision !== revision) update(load());

  function setText(text: string) {
    write(key, text);
    update({ key, revision, text });
  }

  function clearSent(sent: string) {
    // The tutor can move to a new question before this request resolves.
    if (read(key) === sent) write(key, '');
    update((current) =>
      current.key === key && current.text === sent ? { ...current, text: '' } : current
    );
  }

  return { text: draft.text, setText, clearSent };
}
