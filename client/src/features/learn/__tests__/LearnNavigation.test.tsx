import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { navigation, openLesson, options, reply, saved, send } from './learnLessonFixture';
import type { LearnSession } from '../types';

const workbook: LearnSession = {
  ...saved,
  version: 2,
  state: { ...saved.state, phase: 'exercise', index: 2 },
  prompt: { id: 'teacher', prompt: 'Complete the sentence.' },
};

describe('Lesson navigation', () => {
  it('keeps one header and the lesson tools without a duplicate sidebar or premature summary', async () => {
    await openLesson();
    expect(navigation().getByRole('link', { name: 'Back to chapter' })).toHaveAttribute(
      'href',
      '/app/learn'
    );
    expect(screen.queryByRole('navigation', { name: 'Lesson stages' })).toBeNull();
    expect(screen.queryByText(/Lesson contents/)).toBeNull();
    options();
    expect(navigation().queryByRole('button', { name: 'Return to summary' })).toBeNull();
    expect(navigation().getByRole('button', { name: 'Go to workbook' })).toBeEnabled();
    expect(navigation().getByText('Quick reference')).toBeInTheDocument();
    expect(navigation().getByText('Keyboard')).toBeInTheDocument();
    expect(navigation().getByText('Start this lesson over')).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });

  it('allows returning to the summary only after completing the lesson', async () => {
    await openLesson({ ...workbook, state: { ...workbook.state, completed: true } });
    expect(options().getByRole('button', { name: 'Return to summary' })).toBeEnabled();
  });

  it('returns to the saved explanation draft from a completed lesson without a workbook', async () => {
    const complete: LearnSession = {
      ...saved,
      state: { ...saved.state, phase: 'complete', completed: true },
      prompt: null,
      version: 2,
    };
    send.mockResolvedValueOnce(complete).mockResolvedValueOnce({ ...saved, version: 3 });
    await openLesson(saved, { checkCount: 1, exerciseCount: 0 });
    fireEvent.change(reply(), { target: { value: 'Did I get that right?' } });
    fireEvent.click(navigation().getByRole('button', { name: 'Finish lesson' }));
    await screen.findByText('You’ve finished this lesson.');
    fireEvent.click(options().getByRole('button', { name: 'Back to explanations' }));
    await waitFor(() => expect(reply()).toHaveValue('Did I get that right?'));
    expect(send).toHaveBeenLastCalledWith(complete, 'understand', undefined);
  });

  it('shows the bookmarked workbook position before resuming', async () => {
    await openLesson({
      ...saved,
      state: { ...saved.state, phase: 'ready' },
      nextStep: { phase: 'exercise', index: 2, prompt: workbook.prompt },
    });
    expect(navigation().getByRole('heading')).toHaveTextContent('3 / 6');
  });

  it('preserves separate explanation and workbook drafts when switching stages', async () => {
    send.mockResolvedValueOnce(workbook).mockResolvedValueOnce({ ...saved, version: 3 });
    await openLesson();
    fireEvent.change(reply(), { target: { value: 'Why is there no に here?' } });
    fireEvent.click(options().getByRole('button', { name: 'Go to workbook' }));
    expect(await screen.findByText('Workbook question 3 of 6')).toBeInTheDocument();
    expect(reply()).toHaveValue('');
    fireEvent.change(reply(), { target: { value: 'My unfinished answer' } });
    fireEvent.click(options().getByRole('button', { name: 'Back to explanations' }));
    await waitFor(() => expect(reply()).toHaveValue('Why is there no に here?'));
    expect(JSON.parse(sessionStorage.getItem('learn-draft:owner:s:exercise:2')!)).toEqual({
      text: 'My unfinished answer',
    });
    expect(send).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ version: 1 }),
      'workbook',
      undefined
    );
    expect(send).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ version: 2 }),
      'understand',
      undefined
    );
  });
});
