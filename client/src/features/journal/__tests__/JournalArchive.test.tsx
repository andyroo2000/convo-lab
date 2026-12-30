import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { getDeletionPreview, deleteJournalEntry, listJournalEntries } from '../journalApi';
import { JournalDraftStore, newJournalDraft } from '../journalDrafts';
import JournalDraftOutbox from '../journalDraftOutbox';
import JournalSyncContext from '../JournalSyncContext';
import JournalArchiveRow from '../JournalArchiveRow';
import { journalSyncStatus } from '../useJournalSyncReceipt';
import JournalRowActions from '../JournalRowActions';
import useJournalArchive from '../useJournalArchive';

vi.mock('../journalApi', () => ({
  listJournalEntries: vi.fn(),
  getDeletionPreview: vi.fn(),
  deleteJournalEntry: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getDeletionPreview).mockResolvedValue({
    version: 2,
    replyCount: 1,
    practiceCount: 2,
    revision: 'a'.repeat(64),
  });
  localStorage.clear();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
});

function setup(owner = 'a', outbox: JournalDraftOutbox | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <JournalSyncContext.Provider value={outbox}>{children}</JournalSyncContext.Provider>
    </QueryClientProvider>
  );
  return renderHook(() => useJournalArchive(owner), { wrapper });
}

it('lists and deletes an offline draft without sending a server delete', async () => {
  vi.mocked(listJournalEntries).mockRejectedValue(new Error('Offline'));
  const { result } = setup();
  await waitFor(() => expect(result.current.query.isError).toBe(true));
  const draft = { ...newJournalDraft(), body: '映画を見た。' };
  act(() => {
    new JournalDraftStore('a').put(draft);
    result.current.refresh();
  });
  expect(result.current.entries[0].id).toBe(draft.id);
  await act(() =>
    result.current.remove({ ...result.current.entries[0], revision: 'a'.repeat(64) })
  );
  expect(result.current.entries).toHaveLength(0);
  expect(new JournalDraftStore('a').get(draft.id)).toBeNull();
  expect(deleteJournalEntry).not.toHaveBeenCalled();
});

it('binds the delete preview to the offline version even after a newer server refresh', async () => {
  const draft = { ...newJournalDraft(), title: 'Local title', expectedVersion: 1 };
  new JournalDraftStore('a').put(draft);
  new JournalDraftStore('b').put(newJournalDraft());
  vi.mocked(listJournalEntries).mockResolvedValue({
    data: [{ ...draft, title: 'Server title', version: 3, createdAt: 'now', updatedAt: 'now' }],
    nextCursor: null,
  });
  const { result } = setup();
  await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
  expect(result.current.entries[0].version).toBe(1);
  expect(result.current.entries[0].needsAttention).toBe(true);
  expect(result.current.entries).toHaveLength(1);
  expect(result.current.entries[0].title).toBe('Local title');
  vi.mocked(deleteJournalEntry).mockRejectedValue(new Error('Changed elsewhere'));
  await act(() =>
    result.current.remove({ ...result.current.entries[0], revision: 'a'.repeat(64) })
  );
  expect(deleteJournalEntry).toHaveBeenCalledWith(expect.objectContaining({ version: 1 }));
  expect(result.current.error).toContain('Could not delete');
  expect(new JournalDraftStore('a').get(draft.id)).not.toBeNull();
});

function openDelete(title: string) {
  const trigger = screen.getByRole('button', { name: `Actions for ${title}` });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
  return trigger;
}

it('requires confirmation and preserves the row when deletion fails', async () => {
  const remove = vi.fn().mockResolvedValue(false);
  const onDeleted = vi.fn();
  const entry = {
    id: 'entry',
    title: 'Movie night',
    entryDate: '2026-11-12',
    version: 2,
    body: 'Movie notes',
  };
  render(
    <MemoryRouter>
      <JournalRowActions
        entry={entry}
        rename={vi.fn()}
        snapshot={(value) => value}
        onRenamed={vi.fn()}
        remove={remove}
        onDeleted={onDeleted}
      />
    </MemoryRouter>
  );
  openDelete('Movie night');
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Keep entry' }));
  expect(screen.queryByText('Delete this entry?')).not.toBeInTheDocument();
  openDelete('Movie night');
  await screen.findByText(/Replies: 1/);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete entry' }));
  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith(
      expect.objectContaining({ ...entry, revision: 'a'.repeat(64) })
    )
  );
  expect(onDeleted).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Could not finish deleting');
});

function renderDraftRow(remove = vi.fn().mockResolvedValue(true)) {
  const onDeleted = vi.fn();
  const entry = {
    id: 'draft',
    title: null,
    entryDate: '2026-11-13',
    version: 0,
    body: '今日の下書き',
  };
  render(
    <MemoryRouter>
      <JournalRowActions
        entry={entry}
        rename={vi.fn()}
        snapshot={(value) => value}
        onRenamed={vi.fn()}
        remove={remove}
        onDeleted={onDeleted}
      />
    </MemoryRouter>
  );
  const trigger = openDelete('Untitled entry');
  return { remove, onDeleted, trigger, entry };
}

it('previews a draft and restores focus when cancelled with Escape', () => {
  const { remove, trigger } = renderDraftRow();
  const dialog = screen.getByRole('dialog', { name: 'Delete this draft?' });
  expect(screen.getByText('今日の下書き')).toBeInTheDocument();
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(remove).not.toHaveBeenCalled();
});

it('blocks duplicate deletion and dismissal until the request finishes', async () => {
  let finish!: (value: boolean) => void;
  const remove = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        finish = resolve;
      })
  );
  const { onDeleted, entry } = renderDraftRow(remove);
  fireEvent.click(screen.getByRole('button', { name: 'Delete draft' }));
  expect(screen.getByRole('button', { name: 'Deleting…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Keep draft' })).toBeDisabled();
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await act(async () => finish(true));
  expect(remove).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ...entry, revision: undefined })
  );
  expect(onDeleted).toHaveBeenCalledWith('draft');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('keeps edits made after opening the confirmation', async () => {
  const store = new JournalDraftStore('a');
  const draft = { ...newJournalDraft(), body: '昨日', expectedVersion: 1 };
  store.put(draft);
  vi.mocked(listJournalEntries).mockResolvedValue({ data: [], nextCursor: null });
  const { result } = setup();
  await waitFor(() => expect(result.current.entries).toHaveLength(1));
  const preview = result.current.snapshot(result.current.entries[0]);
  store.put({ ...draft, body: '昨日の話' });
  await act(() => result.current.remove(preview));
  expect(deleteJournalEntry).not.toHaveBeenCalled();
  expect(store.get(draft.id)?.body).toBe('昨日の話');
});

it('keeps writing added during the online delete for recovery under a new ID', async () => {
  const store = new JournalDraftStore('a');
  const draft = { ...newJournalDraft(), body: '昨日', expectedVersion: 1 };
  store.put(draft);
  vi.mocked(listJournalEntries).mockResolvedValue({ data: [], nextCursor: null });
  const { result } = setup();
  await waitFor(() => expect(result.current.entries).toHaveLength(1));
  vi.mocked(deleteJournalEntry).mockImplementationOnce(async () => {
    store.put({ ...draft, body: 'まだ書いています。', editId: 'next' });
  });
  await act(() =>
    result.current.remove({ ...result.current.entries[0], revision: 'a'.repeat(64) })
  );
  expect(result.current.error).toContain('New writing was kept');
  expect(store.get(draft.id)?.body).toBe('まだ書いています。');
});

it('does not upgrade a confirmation when a save finishes after preview', async () => {
  const draft = { ...newJournalDraft(), body: '昨日', expectedVersion: 1 };
  const outbox = new JournalDraftOutbox('a', localStorage, async () => ({
    ...draft,
    version: 2,
    createdAt: 'now',
    updatedAt: 'now',
  }));
  outbox.drafts.put(draft);
  vi.mocked(listJournalEntries).mockResolvedValue({ data: [], nextCursor: null });
  const { result } = setup('a', outbox);
  await waitFor(() => expect(result.current.entries).toHaveLength(1));
  const preview = result.current.snapshot(result.current.entries[0]);
  await act(() => outbox.synchronize());
  await act(() => result.current.remove(preview));
  expect(result.current.error).toContain('draft changed');
  expect(deleteJournalEntry).not.toHaveBeenCalled();
});

it.each([
  ['  今朝です。\n次の行', '今朝です。'],
  ['   ', 'Untitled entry'],
  ['夏'.repeat(65), '夏'.repeat(60)],
])('labels untitled entries and shows conflicts for %s', (body, title) => {
  const entry = {
    id: 'entry',
    entryDate: '2026-12-30',
    title: null,
    version: 2,
    body,
    needsAttention: true,
  };
  render(
    <MemoryRouter>
      <JournalArchiveRow entry={entry} selected={false} actions={null} />
    </MemoryRouter>
  );
  expect(screen.getByText(title)).toBeVisible();
  expect(screen.getByText('Needs attention')).toBeVisible();
});

it('does not label a conflict synced even with a matching receipt', () => {
  const draft = newJournalDraft();
  const options = {
    draft,
    receipt: { ...draft, version: draft.expectedVersion, createdAt: '', updatedAt: '' },
    conflict: true,
  };
  expect(journalSyncStatus(false, false, false, options)).toBeNull();
  expect(journalSyncStatus(true, false, false, options)).toContain('needs attention');
});
