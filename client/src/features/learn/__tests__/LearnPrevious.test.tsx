import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { navigation, openLesson, options, reply, saved, send } from './learnLessonFixture';
import type { LearnSession } from '../types';

const second: LearnSession = {
  ...saved,
  state: { ...saved.state, index: 1 },
  prompt: { id: 'second', prompt: 'Can you give an example?' },
};

describe('Previous explanation', () => {
  it.each(['check', 'exercise'] as const)(
    'omits Previous on the first explanation and in the workbook (%s)',
    async (phase) => {
      await openLesson({
        ...saved,
        state: { ...saved.state, phase, index: phase === 'exercise' ? 1 : 0 },
      });
      expect(options().queryByRole('button', { name: 'Previous explanation' })).toBeNull();
    }
  );

  it('keeps both drafts and never submits their text when moving between explanations', async () => {
    send
      .mockResolvedValueOnce({ ...saved, version: 2 })
      .mockResolvedValueOnce({ ...second, version: 3 });
    await openLesson(second);
    expect(reply()).toHaveValue('');
    fireEvent.change(reply(), { target: { value: 'A question about this example' } });
    fireEvent.click(options().getByRole('button', { name: 'Previous explanation' }));
    await waitFor(() => expect(reply()).toHaveValue('Yes'));
    expect(await screen.findByText('Does that make sense so far?')).toBeInTheDocument();
    fireEvent.change(reply(), { target: { value: 'A question about the first example' } });
    fireEvent.click(navigation().getByRole('button', { name: 'Next explanation' }));
    await waitFor(() => expect(reply()).toHaveValue('A question about this example'));
    expect(send).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ version: 1 }),
      'previous',
      undefined
    );
    expect(send).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ version: 2 }),
      'next',
      undefined
    );
    expect(JSON.parse(sessionStorage.getItem('learn-draft:owner:s:check:0')!)).toEqual({
      text: 'A question about the first example',
    });
  });

  it('finishes textbook-only lessons without offering a nonexistent workbook', async () => {
    const finished: LearnSession = {
      ...saved,
      version: 2,
      prompt: null,
      state: { ...saved.state, phase: 'complete', completed: true },
    };
    send.mockResolvedValueOnce(finished);
    await openLesson(saved, { exerciseCount: 0, checkCount: 1 });
    expect(options().queryByRole('button', { name: /workbook/i })).toBeNull();
    fireEvent.click(navigation().getByRole('button', { name: 'Finish lesson' }));
    expect(
      await screen.findByText(/The workbook has no separate exercise set/)
    ).toBeInTheDocument();
    expect(navigation().getByRole('button', { name: 'Review explanations' })).toBeEnabled();
    expect(send).toHaveBeenCalledExactlyOnceWith(saved, 'next', undefined);
  });
});
