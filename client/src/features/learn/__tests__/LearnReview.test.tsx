import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import learnStepKey from '../learnStepKey';
import { navigation, openLesson, options, saved, send } from './learnLessonFixture';
import type { LearnSession } from '../types';

const completed: LearnSession = {
  ...saved,
  prompt: null,
  state: { ...saved.state, phase: 'complete', completed: true },
};

const reviewing: LearnSession = {
  ...saved,
  version: 2,
  state: { ...saved.state, reviewing: true, reviewRun: 2 },
};

describe('Reviewing completed explanations', () => {
  it('starts review from the header and returns to the summary via the options menu', async () => {
    send.mockResolvedValueOnce(reviewing).mockResolvedValueOnce({ ...completed, version: 3 });
    await openLesson(completed);
    fireEvent.click(navigation().getByRole('button', { name: 'Review explanations' }));
    expect(await navigation().findByRole('button', { name: 'Next explanation' })).toBeEnabled();
    fireEvent.click(options().getByRole('button', { name: 'Return to summary' }));
    expect(await navigation().findByRole('button', { name: 'Review explanations' })).toBeEnabled();
    expect(send).toHaveBeenNthCalledWith(1, completed, 'review', undefined);
    expect(send).toHaveBeenNthCalledWith(2, reviewing, 'reflect', undefined);
  });

  it('finishes the review on its last explanation without restarting the workbook', async () => {
    send.mockResolvedValueOnce({ ...completed, version: 3 });
    await openLesson(reviewing, { checkCount: 1 });
    fireEvent.click(navigation().getByRole('button', { name: 'Finish review' }));
    expect(await screen.findByText('You’ve finished this set.')).toBeInTheDocument();
    expect(send).toHaveBeenCalledExactlyOnceWith(reviewing, 'next', undefined);
  });

  it('keeps earlier introductions and past review runs in history', async () => {
    const original = {
      id: 'old',
      stepKey: 'check:0',
      kind: 'clarify' as const,
      text: 'Why?',
      message: 'An earlier explanation',
      segments: [],
    };
    const turns = [
      original,
      { ...original, id: 'past', stepKey: 'review:1:0', message: 'First review' },
      { ...original, id: 'current', stepKey: 'review:2:0', message: 'Current review' },
    ];
    await openLesson({ ...reviewing, state: { ...reviewing.state, turns } });
    expect(screen.getByText('Current review')).toBeInTheDocument();
    expect(screen.queryByText('An earlier explanation')).toBeNull();
    expect(screen.queryByText('First review')).toBeNull();
    fireEvent.click(screen.getByText('Earlier questions and feedback'));
    await waitFor(() => expect(screen.getByText('An earlier explanation')).toBeVisible());
    expect(screen.getByText('First review')).toBeVisible();
    expect(screen.getAllByText('Current review')).toHaveLength(1);
    expect(learnStepKey(reviewing.state)).toBe('review:2:0');
    expect(learnStepKey({ ...reviewing.state, reviewRun: 1 })).toBe('review:1:0');
    expect(learnStepKey(completed.state)).toBe('complete:0');
  });
});
