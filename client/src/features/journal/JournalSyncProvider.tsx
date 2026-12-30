import { useEffect, useMemo, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import JournalDraftOutbox from './journalDraftOutbox';
import JournalSyncContext from './JournalSyncContext';

const JournalSyncProvider = ({ ownerId, children }: { ownerId: string; children: ReactNode }) => {
  const client = useQueryClient();
  const outbox = useMemo(() => new JournalDraftOutbox(ownerId), [ownerId]);
  const originals = useMemo(() => {
    try {
      return outbox.drafts.unreadable();
    } catch {
      return null;
    }
  }, [outbox]);
  useEffect(() => {
    outbox.resume();
    const sync = () => {
      outbox.synchronize().catch(() => undefined);
    };
    const reconnect = () => {
      outbox.reconnect();
      sync();
    };
    const seen = new Map<string, number>();
    const unsubscribe = outbox.subscribe(() => {
      outbox.receipts.forEach(({ entry }) => {
        if (seen.get(entry.id) === entry.version) return;
        seen.set(entry.id, entry.version);
        client.invalidateQueries({ queryKey: ['journal-archive', ownerId] }).catch(() => undefined);
      });
    });
    const timer = window.setInterval(sync, 3000);
    window.addEventListener('online', reconnect);
    window.addEventListener('focus', sync);
    sync();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('focus', sync);
      unsubscribe();
      outbox.stop();
    };
  }, [client, outbox, ownerId]);
  return (
    <JournalSyncContext.Provider value={outbox}>
      {originals === null && (
        <p role="alert">
          Device storage is unavailable. Keep this tab open and copy any unsaved writing before
          leaving.
        </p>
      )}
      {originals?.length ? (
        <details>
          <summary>Some drafts couldn’t be opened. Copy the original data for recovery.</summary>
          <p>These copies can contain private writing. Save them somewhere private.</p>
          <textarea readOnly aria-label="Unreadable drafts" value={originals.join('\n\n')} />
        </details>
      ) : null}
      {children}
    </JournalSyncContext.Provider>
  );
};

export default JournalSyncProvider;
