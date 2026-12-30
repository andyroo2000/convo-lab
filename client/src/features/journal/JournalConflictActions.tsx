import { useState, useEffect, useRef } from 'react';
import { getJournalEntry } from './journalApi';
import type { JournalEntry, JournalDraft } from './types';
import type useJournalEditor from './useJournalEditor';

type Editor = ReturnType<typeof useJournalEditor>;

function useOnlinePreview(id?: string) {
  // Each edit remounts this preview. A previous copy cannot protect newer writing.
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), [id]);
  const [latest, setLatest] = useState<JournalEntry>();
  const [notice, setNotice] = useState('');
  const [checking, setChecking] = useState(false);

  async function check(open?: (entry: JournalEntry) => void) {
    if (!id || checking) return;
    const controller = new AbortController();
    request.current = controller;
    setChecking(true);
    setNotice('');
    try {
      const remote = await getJournalEntry({ id, signal: controller.signal });
      if (controller.signal.aborted) return;
      setLatest(remote);
      if (open && remote.version !== latest?.version) {
        setNotice('The online entry changed. Review it again.');
        return;
      }
      open?.(remote);
    } catch {
      setNotice('Online entry unavailable. Keep your writing as a new entry or try again later.');
    } finally {
      setChecking(false);
    }
  }
  return { latest, notice, checking, check };
}

const SwitchActions = ({
  editor,
  copy,
  checking,
  check,
}: {
  editor: Editor;
  copy: JournalDraft | null;
  checking: boolean;
  check: ReturnType<typeof useOnlinePreview>['check'];
}) => {
  const [discarding, setDiscarding] = useState(false);
  return copy || discarding ? (
    <>
      {!copy && <p role="alert">Discarding your unsynced writing cannot be undone.</p>}
      <button
        type="button"
        className="btn-secondary"
        disabled={editor.busy || checking}
        onClick={() => {
          setDiscarding(false);
          return check((remote) => editor.openLatest(remote, copy));
        }}
      >
        {copy ? 'Open latest version' : 'Confirm discard and open online version'}
      </button>
      {!copy && (
        <button type="button" className="btn-secondary" onClick={() => setDiscarding(false)}>
          Cancel
        </button>
      )}
    </>
  ) : (
    <button
      type="button"
      className="btn-secondary"
      disabled={editor.busy || checking}
      onClick={() => setDiscarding(true)}
    >
      Discard this device’s copy…
    </button>
  );
};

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
          <SwitchActions editor={editor} copy={copy} checking={checking} check={check} />
        </div>
      ) : (
        <button
          type="button"
          disabled={checking || editor.busy}
          className="btn-secondary"
          onClick={() => check()}
        >
          {checking ? 'Checking…' : 'Review latest version'}
        </button>
      )}
    </div>
  );
};
export default JournalConflictActions;
