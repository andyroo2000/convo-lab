import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';
import LearnComposer from '../LearnComposer';

const field = () => screen.getByRole('textbox', { name: 'Your reply' });
const check = { storageKey: 'check', busy: false, suggestYes: true };

describe('Learn understanding checks', () => {
  beforeEach(() => {
    sessionStorage.clear();
    saveKeyboardMode('device');
  });

  it('waits for the question, then lets Enter submit the selected suggestion', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <LearnComposer storageKey="practice" busy={false} onSend={onSend} />
    );
    const input = field();
    await user.click(input);
    rerender(<LearnComposer {...check} busy onSend={onSend} />);
    expect(input).toHaveValue('');
    rerender(<LearnComposer {...check} onSend={onSend} />);
    expect(input).toHaveFocus();
    expect(input).toHaveValue('Yes');
    expect(input).toMatchObject({ selectionStart: 0, selectionEnd: 3 });
    expect(sessionStorage.getItem(check.storageKey)).toBeNull();
    expect(onSend).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('message', 'Yes');
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('allows typing a question over Yes and keeps that draft on return', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const { rerender } = render(<LearnComposer {...check} onSend={onSend} />);
    await user.type(field(), 'Why?');
    expect(field()).toHaveValue('Why?');
    rerender(<LearnComposer storageKey="practice" busy={false} onSend={onSend} />);
    expect(field()).toHaveValue('');
    rerender(<LearnComposer {...check} onSend={onSend} />);
    expect(field()).toHaveValue('Why?');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('keeps a deleted suggestion empty even on remount', async () => {
    const user = userEvent.setup();
    const composer = <LearnComposer {...check} onSend={vi.fn()} />;
    const { unmount } = render(composer);
    await user.click(field());
    await user.keyboard('{Backspace}');
    expect(field()).toHaveValue('');
    unmount();
    render(composer);
    expect(field()).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
  });

  it('treats a saved Yes as the learner’s own draft', () => {
    sessionStorage.setItem(check.storageKey, JSON.stringify({ text: 'Yes' }));
    const onSend = vi.fn();
    const { rerender } = render(<LearnComposer {...check} busy onSend={onSend} />);
    expect(field()).toHaveValue('Yes');
    rerender(<LearnComposer {...check} suggestYes={false} onSend={onSend} />);
    expect(field()).toHaveValue('Yes');
  });

  it('leaves focus elsewhere and removes the suggestion on clarification', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const lesson = (suggestYes: boolean) => (
      <>
        <button type="button">Options</button>
        <LearnComposer {...check} suggestYes={suggestYes} onSend={onSend} />
      </>
    );
    const { rerender } = render(lesson(false));
    const options = screen.getByRole('button', { name: 'Options' });
    await user.click(options);
    rerender(lesson(true));
    expect(field()).toHaveValue('Yes');
    expect(options).toHaveFocus();
    rerender(lesson(false));
    expect(field()).toHaveValue('');
  });

  it('keeps the suggested reply available when Send fails', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockRejectedValue(new Error('Offline'));
    render(<LearnComposer {...check} onSend={onSend} />);
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith('message', 'Yes');
    expect(field()).toHaveValue('Yes');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledTimes(2);
  });
});
