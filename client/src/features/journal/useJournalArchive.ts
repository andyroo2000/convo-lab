import { useCallback, useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useJournalSync } from './JournalSyncContext';
import { deleteJournalEntry, listJournalEntries } from './journalApi';
import { JournalDraftStore } from './journalDrafts';
import renameJournalEntry from './journalRename';
import { removeJournalDeviceData } from './journalDeviceCleanup';
import type { JournalDraft, JournalEntry } from './types';

type Preview = Pick<JournalEntry, 'id' | 'title' | 'entryDate' | 'version' | 'body'> & {
  revision?: string;
};

function matchesPreview(entry: Preview, draft: JournalDraft | null) {
  return (
    !draft ||
    (draft.expectedVersion === entry.version &&
      draft.body === entry.body &&
      draft.title === entry.title &&
      draft.entryDate === entry.entryDate)
  );
}

function needsAttention(
  draft: JournalDraft,
  online: Preview | undefined,
  outbox: ReturnType<typeof useJournalSync>['outbox']
) {
  return Boolean(outbox?.blocked.has(draft.id)) || (online?.version ?? 0) > draft.expectedVersion;
}

export default function useJournalArchive(ownerId: string) {
  const client = useQueryClient();
  const { outbox, revision } = useJournalSync();
  const store = useMemo(() => new JournalDraftStore(ownerId), [ownerId]);
  const [drafts, setDrafts] = useState<JournalDraft[]>([]);
  const [error, setError] = useState('');
  const [draftReadError, setDraftReadError] = useState('');
  const query = useInfiniteQuery({
    queryKey: ['journal-archive', ownerId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => listJournalEntries(pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    networkMode: 'offlineFirst',
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: 'always',
  });
  const refresh = useCallback(() => {
    try {
      setDrafts(store.list().filter((draft) => !draft.rootEntryId));
      setDraftReadError('');
    } catch {
      setDraftReadError('Device drafts could not be read. Keep open entries on screen.');
    }
  }, [store]);
  useEffect(() => {
    refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [revision, refresh]);

  const entries = useMemo(() => {
    const items = new Map<string, Preview & { needsAttention?: boolean }>();
    query.data?.pages.forEach((page) => page.data.forEach((entry) => items.set(entry.id, entry)));
    drafts.forEach((draft) => {
      const online = items.get(draft.id);
      items.set(draft.id, {
        ...draft,
        version: draft.expectedVersion,
        needsAttention: needsAttention(draft, online, outbox),
      });
    });
    return [...items.values()].sort(
      (a, b) => b.entryDate.localeCompare(a.entryDate) || b.id.localeCompare(a.id)
    );
  }, [drafts, query.data, outbox]);

  const saved = useCallback(() => {
    refresh();
    client.invalidateQueries({ queryKey: ['journal-archive', ownerId] }).catch(() => undefined);
  }, [client, ownerId, refresh]);

  const { refetch } = query;
  const refreshContents = useCallback(() => {
    refresh();
    refetch({ cancelRefetch: false }).catch(() => undefined);
  }, [refresh, refetch]);

  async function removeEntry(entry: Preview, settledVersion = 0) {
    if (settledVersion > entry.version || !matchesPreview(entry, store.get(entry.id))) {
      setError('This draft changed. Reopen Contents and check the latest writing before deleting.');
      return false;
    }
    try {
      if (entry.version > 0) {
        if (!entry.revision) throw new Error();
        await deleteJournalEntry({ ...entry, revision: entry.revision });
      }
    } catch {
      setError('Could not delete this entry online. Refresh and try again.');
      return false;
    }
    try {
      const local = store.get(entry.id);
      if (!matchesPreview(entry, local)) {
        setError('New writing was kept on this device. Reopen Contents to review it.');
        refresh();
        return false;
      }
      removeJournalDeviceData(ownerId, entry.id);
      saved();
      setError('');
      return true;
    } catch {
      setError(
        'The device copy could not be removed. Any online deletion succeeded; retry to clear this copy.'
      );
      return false;
    }
  }

  async function remove(entry: Preview) {
    try {
      if (!outbox) return await removeEntry(entry);
      return await outbox.mutate(entry.id, (version) => removeEntry(entry, version));
    } catch {
      setError('Could not delete this entry online. Your writing is kept.');
      return false;
    }
  }

  async function rename(entry: Pick<JournalEntry, 'id' | 'version'>, title: string) {
    try {
      if (outbox)
        await outbox.mutate(entry.id, (version) =>
          renameJournalEntry(store, { ...entry, version: Math.max(entry.version, version) }, title)
        );
      else await renameJournalEntry(store, entry, title);
    } finally {
      saved();
    }
  }

  function snapshot(entry: (typeof entries)[number]) {
    const local = store.get(entry.id);
    return local ? { ...local, version: local.expectedVersion } : entry;
  }

  return {
    query,
    entries,
    drafts,
    error: error || draftReadError,
    saved,
    remove,
    rename,
    snapshot,
    refresh: refreshContents,
  };
}
