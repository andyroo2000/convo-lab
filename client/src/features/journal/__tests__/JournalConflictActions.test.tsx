import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import JournalConflictActions from '../JournalConflictActions';
import { getJournalEntry } from '../journalApi';
import { newJournalDraft } from '../journalDrafts';
import type useJournalEditor from '../useJournalEditor';

vi.mock('../journalApi', () => ({ getJournalEntry: vi.fn() }));

it('requires confirmation and shows a changed online version before switching', async () => {
  const draft = newJournalDraft();
  const entry = { ...draft, body: '今朝', version: 2, createdAt: '', updatedAt: '' };
  const latest = { ...entry, body: '今夜', version: 3 };
  vi.mocked(getJournalEntry)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(entry)
    .mockResolvedValue(latest);
  const openLatest = vi.fn();
  const editor = { draft, openLatest, busy: false } as unknown as ReturnType<
    typeof useJournalEditor
  >;
  render(<JournalConflictActions editor={editor} onOpen={vi.fn()} />);
  const click = async (name: RegExp) =>
    fireEvent.click(await screen.findByRole('button', { name }));
  await click(/Review latest/);
  expect(await screen.findByText(/Online entry unavailable/)).toBeVisible();
  await click(/Review latest/);
  await click(/Discard this/);
  await click(/Cancel/);
  expect(getJournalEntry).toHaveBeenCalledTimes(2);
  await click(/Discard this/);
  await click(/Confirm discard/);
  expect(await screen.findByText(/online entry changed/)).toBeVisible();
  expect(screen.getByText('今夜')).toBeVisible();
  expect(openLatest).not.toHaveBeenCalled();
  await click(/Discard this/);
  await click(/Confirm discard/);
  expect(openLatest).toHaveBeenCalledWith(latest, null);
});

it('cancels pending review when newer writing replaces the panel', () => {
  const editor = { draft: newJournalDraft() } as unknown as ReturnType<typeof useJournalEditor>;
  vi.mocked(getJournalEntry).mockReturnValueOnce(new Promise(() => {}));
  const view = render(<JournalConflictActions editor={editor} onOpen={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Review latest/ }));
  const signal = vi.mocked(getJournalEntry).mock.lastCall?.[0].signal;
  view.unmount();
  expect(signal?.aborted).toBe(true);
});
