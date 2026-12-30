import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { startClarification } from '../journalClarification';
import { JsonRequestError } from '../../../lib/apiClient';
import { getJournalEntry, saveJournalDraft, submitJournalEntry } from '../journalApi';
import { JournalDraftStore, newJournalDraft } from '../journalDrafts';
import useJournalEditor from '../useJournalEditor';
import { journalVersionPrefix } from '../useJournalVersion';
import type { JournalEntry } from '../types';

vi.mock('../journalApi', () => ({
  getJournalEntry: vi.fn(),
  saveJournalDraft: vi.fn(),
  submitJournalEntry: vi.fn(),
}));
vi.mock('../journalClarification', async (original) => ({
  ...(await original<typeof import('../journalClarification')>()),
  startClarification: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(startClarification).mockImplementation(async (entry) => ({
    id: 'meaning',
    sourceVersion: entry.version,
    revision: 0,
    status: 'resolved',
    question: null,
    error: null,
    updatedAt: '',
  }));
  localStorage.clear();
});

function setup() {
  const draft = { ...newJournalDraft(), body: '映画を見ました。' };
  const store = new JournalDraftStore('a');
  store.put(draft);
  const onSaved = vi.fn();
  const utils = renderHook(() => useJournalEditor({ ownerId: 'a', entryId: draft.id, onSaved }));
  const entry: JournalEntry = {
    ...draft,
    title: 'Movie night',
    version: 2,
    createdAt: 'now',
    updatedAt: 'now',
  };
  return { ...utils, store, draft, entry, onSaved };
}

it('opens device drafts without requiring a connection and persists each edit', () => {
  const { result, store, draft } = setup();
  expect(getJournalEntry).not.toHaveBeenCalled();
  act(() => result.current.change({ body: '今日は雨でした。' }));
  expect(store.get(draft.id)?.body).toBe('今日は雨でした。');
  expect(result.current.locallySaved).toBe(true);
});

it('saves before submitting and uses the returned server version', async () => {
  const { result, entry, store, draft } = setup();
  vi.mocked(saveJournalDraft).mockResolvedValue(entry);
  await act(() => result.current.save(true));
  expect(submitJournalEntry).toHaveBeenCalledWith(entry, 'meaning');
  expect(store.get(draft.id)).toBeNull();
  expect(result.current.draft?.expectedVersion).toBe(2);
  expect(result.current.submitted).toBe(1);
});

it('keeps an offline draft and does not submit when saving fails', async () => {
  const { result, store, draft } = setup();
  vi.mocked(saveJournalDraft).mockRejectedValue(new Error('Offline'));
  await act(() => result.current.save(true));
  expect(result.current.error).toBe('Offline');
  expect(store.get(draft.id)?.body).toBe(draft.body);
  expect(submitJournalEntry).not.toHaveBeenCalled();
});

it('preserves conflicting writing as a separate draft without overwriting the server', async () => {
  const { result, draft, store } = setup();
  vi.mocked(saveJournalDraft).mockRejectedValue(new JsonRequestError('Changed', 409, {}));
  await act(() => result.current.save());
  expect(result.current.conflict).toBe(true);
  const copy = result.current.copyAsNew();
  expect(copy?.id).not.toBe(draft.id);
  expect(copy?.expectedVersion).toBe(0);
  expect(store.list()).toHaveLength(2);
});

it('does not replace an edited title with a generated title', () => {
  const { result, entry } = setup();
  act(() => result.current.change({ title: 'My title' }));
  act(() => result.current.acceptGeneratedEntry(entry));
  expect(result.current.draft?.title).toBe('My title');
});

it('adopts the generated title immediately after a blank-title submission', async () => {
  const { result, entry } = setup();
  vi.mocked(saveJournalDraft).mockResolvedValue({ ...entry, title: null });
  await act(() => result.current.save(true));
  act(() => result.current.acceptGeneratedEntry({ ...entry, version: 3 }));
  expect(result.current.draft?.title).toBe('Movie night');
  expect(result.current.draft?.expectedVersion).toBe(3);
});

it('does not let an older entry load overwrite a title already received from feedback', async () => {
  const draft = newJournalDraft();
  let finishLoad: (entry: JournalEntry) => void = () => undefined;
  vi.mocked(getJournalEntry).mockImplementation(
    () =>
      new Promise((resolve) => {
        finishLoad = resolve;
      })
  );
  const { result } = renderHook(() =>
    useJournalEditor({ ownerId: 'a', entryId: draft.id, onSaved: vi.fn() })
  );
  const generated = {
    ...draft,
    title: 'A new title',
    version: 2,
    createdAt: 'now',
    updatedAt: 'now',
  };
  act(() => result.current.acceptGeneratedEntry(generated));
  await act(async () => finishLoad({ ...generated, title: null, version: 1 }));
  expect(result.current.draft?.title).toBe('A new title');
  expect(result.current.draft?.expectedVersion).toBe(2);
});

it('ignores a save completing after switching accounts', async () => {
  const draft = newJournalDraft();
  new JournalDraftStore('a').put(draft);
  const other = newJournalDraft();
  new JournalDraftStore('b').put(other);
  let complete: (entry: JournalEntry) => void = () => undefined;
  vi.mocked(saveJournalDraft).mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      })
  );
  const onSaved = vi.fn();
  const { result, rerender } = renderHook(
    ({ ownerId, entryId }) => useJournalEditor({ ownerId, entryId, onSaved }),
    {
      initialProps: { ownerId: 'a', entryId: draft.id },
    }
  );
  let pending: Promise<unknown>;
  act(() => {
    pending = result.current.save(true);
  });
  rerender({ ownerId: 'b', entryId: other.id });
  await act(async () => {
    complete({ ...draft, version: 1, createdAt: 'now', updatedAt: 'now' });
    await pending;
  });
  expect(result.current.draft?.id).toBe(other.id);
  expect(submitJournalEntry).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
  expect(new JournalDraftStore('a').get(draft.id)).toBeNull();
});

it('loads saved entries when no local draft exists', async () => {
  const draft = newJournalDraft();
  vi.mocked(getJournalEntry).mockResolvedValue({
    ...draft,
    version: 3,
    createdAt: 'now',
    updatedAt: 'now',
  });
  const { result } = renderHook(() =>
    useJournalEditor({ ownerId: 'a', entryId: draft.id, onSaved: vi.fn() })
  );
  await waitFor(() => expect(result.current.draft?.expectedVersion).toBe(3));
});

it('reports a submit failure separately after the writing was saved', async () => {
  const { result, entry, store, draft } = setup();
  vi.mocked(saveJournalDraft).mockResolvedValue(entry);
  vi.mocked(submitJournalEntry).mockRejectedValue(new Error('Unavailable'));
  await act(() => result.current.save(true));
  expect(result.current.error).toBe(
    'Saved, but feedback could not be requested. Try Submit again.'
  );
  expect(result.current.conflict).toBe(false);
  expect(store.get(draft.id)).toBeNull();
});

it('reports unsuccessful submission so the edit form can remain open', async () => {
  const { result, entry } = setup();
  vi.mocked(saveJournalDraft).mockResolvedValue(entry);
  vi.mocked(submitJournalEntry).mockRejectedValue(new Error('Offline'));
  let saved: unknown;
  await act(async () => {
    saved = await result.current.save(true);
  });
  expect(saved).not.toBe(true);
  expect(result.current.error).toContain('feedback could not be requested');
});

it('waits for meaning clarification before requesting the existing feedback', async () => {
  const { result, entry } = setup();
  vi.mocked(saveJournalDraft).mockResolvedValue(entry);
  vi.mocked(startClarification).mockResolvedValue({
    id: 'meaning',
    sourceVersion: entry.version,
    revision: 0,
    status: 'waiting',
    question: { id: 'drive', prompt: 'Who was driving?', choices: ['Me', 'Molly'] },
    error: null,
    updatedAt: '',
  });
  let saved: Promise<boolean>;
  act(() => {
    saved = result.current.save(true);
  });
  await waitFor(() => expect(result.current.clarification.state?.status).toBe('waiting'));
  expect(submitJournalEntry).not.toHaveBeenCalled();
  expect(result.current.busy).toBe(true);
  act(() => result.current.clarification.cancel());
  await act(async () => {
    expect(await saved).toBe(false);
  });
  expect(submitJournalEntry).not.toHaveBeenCalled();
  expect(result.current.draft?.body).toBe(entry.body);
});

it('opens new feedback on Draft even if Final was last viewed, but preserves preference on failure', async () => {
  const { result, entry, draft } = setup();
  const key = `${journalVersionPrefix('a')}${draft.id}`;
  localStorage.setItem(key, 'final');
  vi.mocked(saveJournalDraft)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(entry);
  await act(() => result.current.save(true));
  expect(localStorage.getItem(key)).toBe('final');
  await act(() => result.current.save(true));
  expect(localStorage.getItem(key)).toBe('draft');
});

it('recognizes missing entries without exposing the server exception and resets on navigation', async () => {
  vi.mocked(getJournalEntry).mockRejectedValueOnce(
    new JsonRequestError('No query results for model App\\JournalEntry', 404, {})
  );
  const { result, rerender } = renderHook(
    ({ entryId }) => useJournalEditor({ ownerId: 'a', entryId, onSaved: vi.fn() }),
    { initialProps: { entryId: 'missing' } }
  );
  await waitFor(() => expect(result.current.notFound).toBe(true));
  expect(result.current.error).toBe('');
  expect(result.current.draft).toBeNull();
  const draft = newJournalDraft();
  vi.mocked(getJournalEntry).mockResolvedValue({
    ...draft,
    version: 1,
    createdAt: 'now',
    updatedAt: 'now',
  });
  rerender({ entryId: draft.id });
  await waitFor(() => expect(result.current.draft?.id).toBe(draft.id));
  expect(result.current.notFound).toBe(false);
});

it('does not turn a server outage into a missing-page message', async () => {
  vi.mocked(getJournalEntry).mockRejectedValue(new JsonRequestError('Unavailable', 503, {}));
  const { result } = renderHook(() =>
    useJournalEditor({ ownerId: 'a', entryId: 'entry', onSaved: vi.fn() })
  );
  await waitFor(() =>
    expect(result.current.error).toBe('Could not load this entry. Please try again.')
  );
  expect(result.current.notFound).toBe(false);
});

it('keeps local writing editable if saving returns a missing-entry response', async () => {
  const { result, store, draft } = setup();
  vi.mocked(saveJournalDraft).mockRejectedValue(new JsonRequestError('Not found', 404, {}));
  await act(() => result.current.save());
  expect(result.current.notFound).toBe(false);
  expect(result.current.draft?.body).toBe(draft.body);
  expect(store.get(draft.id)?.body).toBe(draft.body);
});

it('opens the online version only after validating the independent copy', async () => {
  const { result, store, draft, entry } = setup();
  vi.mocked(saveJournalDraft).mockRejectedValue(new JsonRequestError('Conflict', 409, {}));
  await act(() => result.current.save());
  const copy = result.current.copyAsNew()!;
  store.discard(copy);
  act(() => result.current.openLatest(entry, copy));
  expect(store.get(draft.id)).toEqual(draft);
  store.put(copy);
  act(() => result.current.openLatest({ ...entry, body: 'オンライン' }, copy));
  expect(result.current.draft?.body).toBe('オンライン');
  expect(store.get(draft.id)).toBeNull();
  expect(store.get(copy.id)?.body).toBe(draft.body);
  expect(saveJournalDraft).toHaveBeenCalledOnce();
});
it('checks for local writing again before retrying an unavailable entry', async () => {
  const draft = { ...newJournalDraft(), body: '今朝' };
  vi.mocked(getJournalEntry).mockRejectedValue(new Error('offline'));
  const { result } = renderHook(() =>
    useJournalEditor({ ownerId: 'a', entryId: draft.id, onSaved: vi.fn() })
  );
  await waitFor(() => expect(result.current.error).toContain('Could not load'));
  new JournalDraftStore('a').put(draft);
  act(() => result.current.retryLoad());
  expect(result.current.draft).toEqual(draft);
  expect(getJournalEntry).toHaveBeenCalledOnce();
  expect(result.current.error).toBe('');
});

it('refetches on retry and retires the action for a missing entry', async () => {
  vi.mocked(getJournalEntry)
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new JsonRequestError('Gone', 404, {}));
  const { result } = renderHook(() =>
    useJournalEditor({ ownerId: 'a', entryId: 'entry', onSaved: vi.fn() })
  );
  await waitFor(() => expect(result.current.loadFailed).toBe(true));
  act(() => result.current.retryLoad());
  await waitFor(() => expect(result.current.notFound).toBe(true));
  expect(result.current.loadFailed).toBe(false);
  expect(getJournalEntry).toHaveBeenCalledTimes(2);
});
