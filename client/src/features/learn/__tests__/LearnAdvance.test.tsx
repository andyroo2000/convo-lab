import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { navigation, openLesson, options, refresh, reply, saved, send } from './learnLessonFixture';
import type { LearnSession } from '../types';

const second: LearnSession = {
  ...saved,
  state: { ...saved.state, index: 1 },
  prompt: {
    id: 'second',
    prompt: 'What does the phrase mean?',
    teaching: {
      title: 'Typical qualities',
      explanation: 'Describe something characteristic.',
      example: { japanese: '春らしいね。', english: 'It’s springlike.' },
    },
  },
  version: 2,
  nextStep: null,
};

const preloaded: LearnSession = {
  ...saved,
  nextStep: { phase: 'check', index: 1, prompt: second.prompt },
};

function pendingStep() {
  let finish!: (session: LearnSession) => void;
  let fail!: (reason: Error) => void;
  send.mockReturnValueOnce(
    new Promise((resolve, reject) => {
      finish = resolve;
      fail = reject;
    })
  );
  return { finish, fail };
}

async function startAdvance() {
  const cache = await openLesson(preloaded);
  const current = () => cache.getQueryData<LearnSession>(['learn-session', 'owner', 'rashii']);
  fireEvent.click(navigation().getByRole('button', { name: 'Next explanation' }));
  await waitFor(() => expect(current()?.prompt?.id).toBe('second'));
  return current;
}

describe('Immediate lesson advancement', () => {
  it('offers one way to begin the workbook and gates its next question until answered', async () => {
    const ready: LearnSession = {
      ...saved,
      version: 2,
      prompt: null,
      state: { ...saved.state, phase: 'ready' },
    };
    const workbook: LearnSession = {
      ...saved,
      version: 3,
      state: { ...saved.state, phase: 'exercise' },
      prompt: { id: 'question-1', prompt: '天気は＿＿らしい。' },
    };
    send.mockResolvedValueOnce(ready).mockResolvedValueOnce(workbook);
    await openLesson(saved, { checkCount: 1 });
    fireEvent.click(navigation().getByRole('button', { name: 'Continue to workbook' }));
    fireEvent.click(await navigation().findByRole('button', { name: 'Start workbook' }));
    const next = await navigation().findByRole('button', { name: 'Next question' });
    expect(next).toBeDisabled();
    fireEvent.click(next);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenNthCalledWith(1, saved, 'next', undefined);
    expect(send).toHaveBeenNthCalledWith(2, ready, 'next', undefined);
  });

  it('shows the next step immediately, blocks repeat navigation and confirms the server version', async () => {
    const pending = pendingStep();
    const current = await startAdvance();
    expect(current()?.version).toBe(1);
    expect(current()?.nextStep).toBeNull();
    const next = navigation().getByRole('button', { name: 'Next explanation' });
    expect(next).toBeDisabled();
    expect(screen.getByText('Saving progress…')).toHaveAttribute('role', 'status');
    expect(screen.getByText('What does the phrase mean?')).toBeInTheDocument();
    expect(screen.getByText(/let’s take a look at the next point/)).toBeVisible();
    expect(options().getByRole('button', { name: 'Previous explanation' })).toBeDisabled();
    expect(navigation().getByRole('button', { name: 'Go to workbook' })).toBeDisabled();
    expect(navigation().getByRole('button', { name: 'Start this lesson over' })).toBeDisabled();
    fireEvent.click(next);
    expect(send).toHaveBeenCalledExactlyOnceWith(preloaded, 'next', undefined);
    await act(async () => pending.finish(second));
    await waitFor(() => expect(next).toBeEnabled());
    expect(current()?.version).toBe(2);
  });

  it('restores the original step and its draft after a failed save and refreshes server progress', async () => {
    const pending = pendingStep();
    refresh.mockResolvedValueOnce(preloaded);
    sessionStorage.setItem('learn-draft:owner:s:check:0', JSON.stringify({ text: 'My draft' }));
    const current = await startAdvance();
    await act(async () => pending.fail(new Error('Save failed')));
    await waitFor(() => expect(current()?.state.index).toBe(0));
    expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
    expect(current()?.prompt?.id).toBe('first');
    expect(screen.getAllByText('Does that make sense so far?')).toHaveLength(1);
    expect(screen.queryByText('What does the phrase mean?')).not.toBeInTheDocument();
    expect(screen.queryByText(/let’s take a look at the next point/)).not.toBeInTheDocument();
    expect(reply()).toHaveValue('My draft');
    expect(refresh).toHaveBeenCalled();
  });
});
