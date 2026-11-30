import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import JournalEditorForm from '../JournalEditorForm';
import JournalSyncContext from '../JournalSyncContext';
import JournalDraftOutbox from '../journalDraftOutbox';
import { newJournalDraft } from '../journalDrafts';
import { saveKeyboardMode } from '../journalKeyboardPreference';
import { loadKeyboard } from '../journalKeyboardRuntime';
import useJournalEditor from '../useJournalEditor';
import type { JournalDraft, JournalEntry } from '../types';

vi.mock('../journalKeyboardRuntime', () => ({ loadKeyboard: vi.fn() }));
const dispose = vi.fn();
const attach = vi.fn(() => ({ dispose }));
const onSaved = vi.fn();
const Editor = ({ draft }: { draft: JournalDraft }) => {
  const editor = useJournalEditor({
    ownerId: 'writer',
    entryId: draft.id,
    initialDraft: draft,
    onSaved,
  });
  return <JournalEditorForm editor={editor} ownerId="writer" processing={false} />;
};
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  saveKeyboardMode('built-in');
  vi.mocked(loadKeyboard).mockResolvedValue({
    attach,
    readiness: () => ({ state: 'ready' }),
    retry: vi.fn(),
  });
});
it('keeps the keyboard, focus and selection through pending and completed automatic saves', async () => {
  let finish!: (entry: JournalEntry) => void;
  let sent!: JournalDraft;
  const outbox = new JournalDraftOutbox('writer', localStorage, (draft) => {
    sent = draft;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const draft = newJournalDraft();
  render(
    <JournalSyncContext.Provider value={outbox}>
      <Editor draft={draft} />
    </JournalSyncContext.Provider>
  );
  await waitFor(() => expect(attach).toHaveBeenCalledTimes(1));
  const field = screen.getByRole('textbox') as HTMLTextAreaElement;
  field.focus();
  fireEvent.change(field, { target: { value: '今日は雨' } });
  field.setSelectionRange(3, 4);
  let saving!: Promise<void>;
  await act(async () => {
    saving = outbox.synchronize();
  });
  expect(field).toBeEnabled();
  expect(field).not.toHaveAttribute('readonly');
  await act(async () => {
    finish({ ...sent, version: 1, createdAt: 'now', updatedAt: 'now' });
    await saving;
  });
  expect(onSaved).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox')).toBe(field);
  expect(field).toHaveFocus();
  expect(field.selectionStart).toBe(3);
  expect(field.selectionEnd).toBe(4);
  expect(attach).toHaveBeenCalledTimes(1);
  expect(dispose).not.toHaveBeenCalled();
  expect(screen.queryByText('Preparing Japanese input…')).toBeNull();
});
