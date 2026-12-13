import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import useStudyKeyboardShortcuts from '../useStudyKeyboardShortcuts';

function reviewAnswer() {
  const toggleAnswerAudio = vi.fn(() => true);
  const handleGrade = vi.fn(async () => undefined);
  const runBackgroundTask = vi.fn();
  renderHook(() =>
    useStudyKeyboardShortcuts({
      cardActionPending: false,
      editing: false,
      exitFocusMode: vi.fn(),
      focusMode: true,
      handleGrade,
      handleUndo: vi.fn(async () => undefined),
      interactionBlocked: false,
      onError: vi.fn(),
      revealCurrentCard: vi.fn(),
      revealed: true,
      toggleAnswerAudio,
      reviewPending: false,
      reviewSubmitPending: false,
      runBackgroundTask,
      setEditing: vi.fn(),
    })
  );
  return { toggleAnswerAudio, handleGrade, runBackgroundTask };
}

describe('useStudyKeyboardShortcuts', () => {
  it.each(['Replay', 'Again'])(
    'keeps Space native on %s while accepting number keys',
    async (name) => {
      const { toggleAnswerAudio, handleGrade, runBackgroundTask } = reviewAnswer();
      const click = vi.fn();
      render(
        <>
          <button type="button" data-playing="false" onClick={click}>
            Replay
          </button>
          <button type="button" data-grade="again" onClick={click}>
            Again
          </button>
        </>
      );
      const button = screen.getByRole('button', { name });
      button.focus();
      await userEvent.keyboard('[Space]');
      fireEvent.keyDown(button, { key: 'PageDown', code: 'Numpad3' });
      expect(click).toHaveBeenCalledOnce();
      expect(toggleAnswerAudio).not.toHaveBeenCalled();
      expect(runBackgroundTask).toHaveBeenCalledOnce();
      await runBackgroundTask.mock.calls[0][0]();
      expect(handleGrade).toHaveBeenCalledWith('good');
    }
  );

  it('ignores repeated, modified and composing keys in review', () => {
    const { toggleAnswerAudio, runBackgroundTask } = reviewAnswer();
    [
      { repeat: true },
      { metaKey: true },
      { ctrlKey: true },
      { altKey: true },
      { shiftKey: true },
      { isComposing: true },
      { keyCode: 229 },
    ].forEach((state) => {
      expect(fireEvent.keyDown(window, { code: 'Space', ...state })).toBe(true);
      expect(fireEvent.keyDown(window, { key: '2', ...state })).toBe(true);
    });
    expect(toggleAnswerAudio).not.toHaveBeenCalled();
    expect(runBackgroundTask).not.toHaveBeenCalled();
  });

  it('leaves editing, card menu and furigana controls alone', () => {
    const { toggleAnswerAudio, runBackgroundTask } = reviewAnswer();
    render(
      <>
        <input aria-label="Question" />
        <textarea aria-label="Notes" />
        <select aria-label="Voice" />
        <div contentEditable suppressContentEditableWarning>
          <span>Sentence</span>
        </div>
        <div data-study-action-menu>
          <button type="button">Edit</button>
        </div>
        <span role="button" tabIndex={0} data-known-furigana-hidden>
          読み
        </span>
      </>
    );
    const targets = [
      ...screen.getAllByRole('textbox'),
      screen.getByRole('combobox'),
      screen.getByText('Sentence'),
      ...screen.getAllByRole('button'),
    ];
    targets.forEach((target) => {
      expect(fireEvent.keyDown(target, { code: 'Space' })).toBe(true);
      expect(fireEvent.keyDown(target, { key: '3' })).toBe(true);
    });
    expect(toggleAnswerAudio).not.toHaveBeenCalled();
    expect(runBackgroundTask).not.toHaveBeenCalled();
  });

  it('blocks study input while a promotion interstitial is active', () => {
    const revealCurrentCard = vi.fn();
    const handleGrade = vi.fn(async () => undefined);

    const { rerender } = renderHook(
      ({ interactionBlocked }) =>
        useStudyKeyboardShortcuts({
          cardActionPending: false,
          editing: false,
          exitFocusMode: vi.fn(),
          focusMode: true,
          handleGrade,
          handleUndo: vi.fn(async () => undefined),
          interactionBlocked,
          onError: vi.fn(),
          revealCurrentCard,
          revealed: false,
          toggleAnswerAudio: vi.fn(() => false),
          reviewSubmitPending: false,
          reviewPending: false,
          runBackgroundTask: vi.fn(),
          setEditing: vi.fn(),
        }),
      { initialProps: { interactionBlocked: true } }
    );

    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyDown(window, { code: 'Digit3', key: '3' });
    expect(revealCurrentCard).not.toHaveBeenCalled();
    expect(handleGrade).not.toHaveBeenCalled();

    rerender({ interactionBlocked: false });
    fireEvent.keyDown(window, { code: 'Space' });
    expect(revealCurrentCard).toHaveBeenCalledOnce();
  });

  it('keeps undo available while editing and exits editing on Escape', async () => {
    const handleUndo = vi.fn(async () => undefined);
    const runBackgroundTask = vi.fn();
    const setEditing = vi.fn();

    renderHook(() =>
      useStudyKeyboardShortcuts({
        cardActionPending: false,
        editing: true,
        exitFocusMode: vi.fn(),
        focusMode: true,
        handleGrade: vi.fn(async () => undefined),
        handleUndo,
        interactionBlocked: false,
        onError: vi.fn(),
        revealCurrentCard: vi.fn(),
        revealed: false,
        toggleAnswerAudio: vi.fn(() => false),
        reviewSubmitPending: false,
        reviewPending: false,
        runBackgroundTask,
        setEditing,
      })
    );

    fireEvent.keyDown(window, { ctrlKey: true, key: 'z' });
    expect(runBackgroundTask).toHaveBeenCalledOnce();
    await runBackgroundTask.mock.calls[0][0]();
    expect(handleUndo).toHaveBeenCalledOnce();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(setEditing).toHaveBeenCalledWith(false);
  });

  it('routes reveal, answer audio, grading, and focus exit shortcuts', async () => {
    const exitFocusMode = vi.fn();
    const handleGrade = vi.fn(async () => undefined);
    const revealCurrentCard = vi.fn();
    const runBackgroundTask = vi.fn();
    const toggleAnswerAudio = vi.fn(() => false);

    const { rerender } = renderHook(
      ({ revealed }) =>
        useStudyKeyboardShortcuts({
          cardActionPending: false,
          editing: false,
          exitFocusMode,
          focusMode: true,
          handleGrade,
          handleUndo: vi.fn(async () => undefined),
          interactionBlocked: false,
          onError: vi.fn(),
          revealCurrentCard,
          revealed,
          toggleAnswerAudio,
          reviewSubmitPending: false,
          reviewPending: false,
          runBackgroundTask,
          setEditing: vi.fn(),
        }),
      { initialProps: { revealed: false } }
    );

    fireEvent.keyDown(window, { code: 'Space' });
    expect(revealCurrentCard).toHaveBeenCalledOnce();
    expect(toggleAnswerAudio).not.toHaveBeenCalled();

    rerender({ revealed: true });
    fireEvent.keyDown(window, { code: 'Space' });
    expect(toggleAnswerAudio).toHaveBeenCalledOnce();
    expect(revealCurrentCard).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { code: 'Digit3', key: '3' });
    await runBackgroundTask.mock.calls[0][0]();
    expect(handleGrade).toHaveBeenCalledWith('good');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(exitFocusMode).toHaveBeenCalledOnce();
  });
});
