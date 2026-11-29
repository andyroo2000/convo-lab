import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PracticeComposer from '../PracticeComposer';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';

beforeEach(() => {
  sessionStorage.clear();
  saveKeyboardMode('device');
});
function mount(onSend = vi.fn().mockResolvedValue(true), step = 'answer') {
  return {
    onSend,
    ...render(
      <PracticeComposer
        ownerId="owner"
        sessionId="session"
        step={step}
        portraits={{ narrator: '/narrator.png' }}
        busy={false}
        message={false}
        onSend={onSend}
      />
    ),
  };
}
it('uses the selected narrator and a single-line growing reply field', () => {
  mount();
  expect(screen.getByAltText('Your selected narrator')).toHaveAttribute('src', '/narrator.png');
  expect(screen.getByRole('textbox')).toHaveAttribute('rows', '1');
});
it('does not submit when Enter confirms IME text or inserts a newline', async () => {
  const { onSend } = mount();
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'おもしろかったです。' } });
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(onSend).toHaveBeenCalledExactlyOnceWith('おもしろかったです。'));
  await waitFor(() => expect(input).toHaveValue(''));
});
it('retains exact text after failed submission and restores it after leaving the composer', async () => {
  const original = '  映画はおもしろかったです。\n';
  const first = mount(vi.fn().mockResolvedValue(false));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: original } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }));
  await waitFor(() => expect(first.onSend).toHaveBeenCalledWith(original));
  first.unmount();
  const message = mount(undefined, 'message');
  expect(screen.getByRole('textbox')).toHaveValue('');
  message.unmount();
  mount();
  expect(screen.getByRole('textbox')).toHaveValue(original);
});
