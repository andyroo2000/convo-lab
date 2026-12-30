import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import JournalDeskContext from '../JournalDeskContext';
import JournalEntriesDrawer from '../JournalEntriesDrawer';
import { EditorMessages } from '../JournalEditorMessages';
import type useJournalEditor from '../useJournalEditor';
import './dialogMock';

it('opens the real Contents drawer without resetting the notebook after load failure', () => {
  const reset = vi.fn();
  const refresh = vi.fn();
  const editor = { loadFailed: true, draft: null, error: 'Unavailable' } as unknown as ReturnType<
    typeof useJournalEditor
  >;
  render(
    <JournalDeskContext.Provider
      value={{ target: null, contentsButton: createRef<HTMLButtonElement>() }}
    >
      <JournalEntriesDrawer onOpen={refresh}>Saved entries</JournalEntriesDrawer>
      <EditorMessages editor={editor} writing onOpen={vi.fn()} onClose={reset} />
    </JournalDeskContext.Provider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Back to Contents' }));
  expect(screen.getByRole('dialog', { name: 'Contents' })).toBeVisible();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(reset).not.toHaveBeenCalled();
});

it('honors the editing lock and labels the standalone fallback accurately', () => {
  const reset = vi.fn();
  const editor = { loadFailed: true, draft: null, error: 'Unavailable' } as unknown as ReturnType<
    typeof useJournalEditor
  >;
  const message = <EditorMessages editor={editor} writing onOpen={vi.fn()} onClose={reset} />;
  const view = render(
    <JournalDeskContext.Provider
      value={{
        target: null,
        contentsDisabled: true,
        contentsButton: createRef<HTMLButtonElement>(),
      }}
    >
      {message}
    </JournalDeskContext.Provider>
  );
  expect(screen.getByRole('button', { name: 'Back to Contents' })).toBeDisabled();
  view.rerender(message);
  fireEvent.click(screen.getByRole('button', { name: 'Open blank page' }));
  expect(reset).toHaveBeenCalledTimes(1);
});
