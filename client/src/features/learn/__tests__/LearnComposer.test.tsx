import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';
import LearnComposer from '../LearnComposer';

function pendingReply() {
  let resolve!: () => void;
  const response = new Promise<void>((done) => {
    resolve = done;
  });
  return { onSend: vi.fn(() => response), resolve };
}

describe('Learn message composer', () => {
  beforeEach(() => {
    sessionStorage.clear();
    saveKeyboardMode('device');
  });

  it('sends any reply for the tutor to interpret without a mode switch', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<LearnComposer storageKey="clarify" busy={false} onSend={onSend} />);
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', '返事を書く…');
    expect(screen.queryByRole('button', { name: 'Ask my tutor' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'What does this word mean?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(onSend).toHaveBeenCalledWith('message', 'What does this word mean?')
    );
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue(''));
  });

  it('preserves exact wording on failure and restores the unsent draft after remount', async () => {
    const onSend = vi.fn().mockRejectedValue(new Error('Tutor unavailable'));
    const props = { storageKey: 'retry', busy: false, onSend };
    const { unmount } = render(<LearnComposer {...props} />);
    const answer = '  来るんだらしい。\n';
    fireEvent.change(screen.getByRole('textbox'), { target: { value: answer } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('message', answer));
    expect(screen.getByRole('textbox')).toHaveValue(answer);
    unmount();
    render(<LearnComposer {...props} />);
    expect(screen.getByRole('textbox')).toHaveValue(answer);
  });

  it('restores drafts saved by the old answer/question composer', () => {
    sessionStorage.setItem(
      'question-draft',
      JSON.stringify({ text: 'Why this form?', mode: 'clarify' })
    );
    render(<LearnComposer storageKey="question-draft" busy={false} onSend={vi.fn()} />);
    expect(screen.getByRole('textbox')).toHaveValue('Why this form?');
    expect(screen.queryByRole('button', { name: 'My answer' })).not.toBeInTheDocument();
  });

  it('shows Send only for nonempty text and preserves the field while saving', () => {
    const onSend = vi.fn();
    const { rerender } = render(<LearnComposer storageKey="busy" busy={false} onSend={onSend} />);
    const field = screen.getByRole('textbox', { name: 'Your reply' });
    expect(field).toHaveAttribute('rows', '1');
    expect(field).toHaveAttribute('enterkeyhint', 'send');
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.change(field, { target: { value: '  ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.change(field, { target: { value: 'My answer' } });
    rerender(<LearnComposer storageKey="busy" busy busyLabel="Saving progress…" onSend={onSend} />);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(field).toHaveAttribute('readonly');
    expect(field).toHaveAttribute('title', 'Saving progress…');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(field).toHaveValue('My answer');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('confirms Japanese input before sending and blocks repeat submissions', async () => {
    const pending = pendingReply();
    render(<LearnComposer storageKey="ime" busy={false} onSend={pending.onSend} />);
    const field = screen.getByRole('textbox');
    fireEvent.compositionStart(field);
    fireEvent.change(field, { target: { value: '京都といえば' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.compositionEnd(field);
    fireEvent.keyUp(field, { key: 'Enter' });
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    expect(pending.onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(pending.onSend).toHaveBeenCalledExactlyOnceWith('message', '京都といえば');
    await act(async () => pending.resolve());
    expect(field).toHaveValue('');
  });

  it.each(['', 'A different question'])(
    'clears only the submitted draft after leaving the step with a later draft of "%s"',
    async (newText) => {
      const pending = pendingReply();
      const composer = <LearnComposer storageKey="step" busy={false} onSend={pending.onSend} />;
      const { unmount } = render(composer);
      fireEvent.change(screen.getByRole('textbox'), { target: { value: '旅行は' } });
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
      unmount();
      if (newText) {
        const { unmount: close } = render(composer);
        fireEvent.change(screen.getByRole('textbox'), { target: { value: newText } });
        close();
      }
      await act(async () => pending.resolve());
      render(composer);
      expect(screen.getByRole('textbox')).toHaveValue(newText);
    }
  );
});
