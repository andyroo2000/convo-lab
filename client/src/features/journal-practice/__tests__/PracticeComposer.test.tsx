import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
        busy={false}
        message={false}
        onSend={onSend}
      />
    ),
  };
}
it('explains the tab boundary and warns if storage stops working', () => {
  mount();
  const box = screen.getByRole('textbox');
  fireEvent.change(box, { target: { value: '練習' } });
  expect(screen.getByText(/this tab only/)).toBeVisible();
  const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  try {
    fireEvent.change(box, { target: { value: '練習中' } });
    expect(box).toHaveValue('練習中');
    expect(screen.getByRole('alert')).toHaveTextContent('Copy your text');
  } finally {
    denied.mockRestore();
  }
});
it('starts with a one-line field, showing the plane only for nonempty input', async () => {
  mount();
  expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', '返事を書く…');
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
  expect(screen.queryByRole('button')).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '日本語' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send answer' })).toBeVisible());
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
it('ignores both the key that closes a native IME and a repeated Enter', () => {
  const { onSend } = mount();
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '変換' } });
  fireEvent.compositionStart(input);
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.click(screen.getByRole('button', { name: 'Send answer' }));
  fireEvent.compositionEnd(input);
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Enter', repeat: true });
  expect(onSend).not.toHaveBeenCalled();
});

it.each([true, false])(
  'lets the next Enter send after confirming Japanese text (keyup %s)',
  async (released) => {
    const { onSend } = mount();
    const input = screen.getByRole('textbox');
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    try {
      fireEvent.compositionStart(input);
      fireEvent.change(input, { target: { value: '学校' } });
      fireEvent.compositionEnd(input);
      clock.mockReturnValue(1055);
      expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
      expect(onSend).not.toHaveBeenCalled();
      if (released) fireEvent.keyUp(input, { key: 'Enter' });
      else clock.mockReturnValue(1056);
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(onSend).toHaveBeenCalledExactlyOnceWith('学校');
    } finally {
      clock.mockRestore();
    }
    await waitFor(() => expect(input).toHaveValue(''));
  }
);

it('guards a pending submit against keyboard and pointer double sends', () => {
  const { onSend } = mount(vi.fn().mockReturnValue(new Promise(() => {})));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '行きます。' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.click(screen.getByRole('button', { name: 'Send answer' }));
  expect(onSend).toHaveBeenCalledExactlyOnceWith('行きます。');
});

it('retains exact text after failed submission and restores it after leaving the composer', async () => {
  const original = '  映画はおもしろかったです。\n';
  const first = mount(vi.fn().mockResolvedValue(false));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: original } });
  fireEvent.click(screen.getByRole('button', { name: 'Send answer' }));
  await waitFor(() => expect(first.onSend).toHaveBeenCalledWith(original));
  first.unmount();
  const message = mount(undefined, 'message');
  expect(screen.getByRole('textbox')).toHaveValue('');
  message.unmount();
  mount();
  expect(screen.getByRole('textbox')).toHaveValue(original);
});

it('preserves a new question’s draft and focus across a late acknowledgement', async () => {
  let finish!: (accepted: boolean) => void;
  const onSend = () =>
    new Promise<boolean>((resolve) => {
      finish = resolve;
    });
  const composer = (step: string) => (
    <PracticeComposer
      ownerId="owner"
      sessionId="session"
      step={step}
      busy={false}
      message={false}
      onSend={onSend}
    />
  );
  const view = render(composer('first'));
  const field = screen.getByRole('textbox');
  field.focus();
  fireEvent.change(field, { target: { value: 'はい' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  view.rerender(composer('second'));
  expect(field).toHaveValue('');
  fireEvent.change(field, { target: { value: 'はい' } });
  await act(async () => finish(true));
  expect(field).toHaveFocus();
  expect(field).toHaveValue('はい');
  view.rerender(composer('first'));
  expect(field).toHaveValue('');
});
