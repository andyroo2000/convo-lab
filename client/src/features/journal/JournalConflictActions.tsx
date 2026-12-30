import { useState } from 'react';
import { getJournalEntry } from './journalApi';
import type { JournalEntry, JournalDraft } from './types';
import type useJournalEditor from './useJournalEditor';

type Editor = ReturnType<typeof useJournalEditor>;

function useOnlinePreview(id?: string) {
  const [latest, setLatest] = useState<JournalEntry>();
  const [notice, setNotice] = useState('');
  const [checking, setChecking] = useState(false);

  async function check() {
    if (!id || checking) return;
    setChecking(true);
    setNotice('');
    try {
      setLatest(await getJournalEntry({ id }));
    } catch {
      setNotice('Online entry unavailable. Keep your writing as a new entry or try again later.');
    } finally {
      setChecking(false);
    }
  }
  return { latest, notice, checking, check };
}

const JournalConflictActions = ({
  editor,
  onOpen,
}: {
  editor: Editor;
  onOpen: (id: string) => void;
}) => {
  const [copy, setCopy] = useState<JournalDraft | null>(null);
  const { latest, notice, checking, check } = useOnlinePreview(editor.draft?.id);
  return (
    <div className="space-y-2 text-sm">
      {copy ? (
        <button type="button" className="btn-secondary" onClick={() => onOpen(copy.id)}>
          Open saved copy
        </button>
      ) : (
        <button type="button" className="btn-secondary" onClick={() => setCopy(editor.copyAsNew())}>
          Save my writing as a new entry
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
      {latest ? (
        <div className="space-y-2">
          <p>Online version · {latest.entryDate}</p>
          <p lang="ja" className="max-h-48 overflow-auto whitespace-pre-wrap break-words">
            {latest.title}
            {'\n'}
            {latest.body}
          </p>
          <button
            type="button"
            className="btn-secondary"
            disabled={editor.busy}
            onClick={() => editor.openLatest(latest, copy)}
          >
            {copy ? 'Open latest version' : 'Discard this device’s copy and open online version'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={checking || editor.busy}
          className="btn-secondary"
          onClick={check}
        >
          {checking ? 'Checking…' : 'Review latest version'}
        </button>
      )}
    </div>
  );
};
export default JournalConflictActions;
