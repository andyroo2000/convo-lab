import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { navigation, openLesson, reply, saved, send } from './learnLessonFixture';
import type { LearnSession, LearnTurn } from '../types';

const question = { id: 'rumor', prompt: '明日は＿＿らしい。' };
const first: LearnSession = {
  ...saved,
  stepIndex: 0,
  nextStep: { phase: 'exercise', index: 0, prompt: question, stepIndex: 1 },
};
const yes: LearnTurn = {
  id: 'yes',
  kind: 'acknowledge',
  stepKey: 'check:0',
  prompt: first.prompt,
  text: 'はい',
  message: 'Got it.',
  segments: [],
};
const practice: LearnSession = {
  ...saved,
  version: 2,
  stepIndex: 1,
  state: { ...saved.state, phase: 'exercise', turns: [yes] },
  prompt: question,
  nextStep: null,
};

function submit(text: string) {
  fireEvent.change(reply(), { target: { value: text } });
  fireEvent.keyDown(reply(), { key: 'Enter' });
}

describe('Practice between explanations', () => {
  it('moves once after a check-in, keeping the reply and portrait under the original question', async () => {
    send.mockResolvedValueOnce(practice);
    await openLesson(first);
    expect(navigation().getByRole('button', { name: 'Try it' })).toBeEnabled();
    submit(yes.text);
    expect(await screen.findByText(question.prompt)).toBeVisible();
    expect(screen.getByText('Practice')).toBeVisible();
    expect(navigation().getByText('2 / 10')).toBeVisible();
    expect(navigation().getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(send).toHaveBeenCalledExactlyOnceWith(first, 'message', yes.text);
    expect(screen.getAllByText(yes.text)).toHaveLength(1);
    expect(screen.queryByText(yes.message)).not.toBeInTheDocument();
    expect(screen.getByAltText('Your selected narrator')).toHaveAttribute('src', '/narrator.png');
    expect(reply()).toHaveValue('');
    expect(sessionStorage.getItem('learn-draft:owner:s:check:0')).toBe(
      JSON.stringify({ text: '' })
    );
  });

  it('stays on the explanation for a clarification', async () => {
    const turn: LearnTurn = {
      ...yes,
      text: 'Yes, but why?',
      kind: 'clarify',
      message: 'It is hearsay.',
    };
    send.mockResolvedValueOnce({ ...first, version: 2, state: { ...first.state, turns: [turn] } });
    await openLesson(first);
    submit(turn.text);
    expect(await screen.findByText(turn.message)).toBeVisible();
    expect(navigation().getByText('1 / 10')).toBeVisible();
    expect(screen.queryByText(question.prompt)).not.toBeInTheDocument();
    expect(screen.getByAltText('Your selected narrator')).toHaveAttribute('src', '/narrator.png');
  });

  const answer: LearnTurn = {
    ...yes,
    id: 'answer',
    kind: 'answer',
    stepKey: 'exercise:0',
    text: '雨',
    message: 'That works.',
    prompt: question,
  };
  const answered: LearnSession = {
    ...practice,
    version: 3,
    state: { ...practice.state, answered: true, turns: [yes, answer] },
    nextStep: {
      phase: 'check',
      index: 1,
      stepIndex: 2,
      prompt: { id: 'contrast', prompt: 'What is the difference?' },
    },
  };
  const nextPoint: LearnSession = {
    ...answered,
    version: 4,
    stepIndex: 2,
    state: { ...answered.state, phase: 'check', index: 1, answered: false },
    prompt: answered.nextStep!.prompt,
    nextStep: null,
  };

  it('keeps accepted feedback in view and opens the next point in one message', async () => {
    send.mockResolvedValueOnce(nextPoint);
    await openLesson(practice);
    const field = reply();
    field.focus();
    submit(answer.text);
    expect(await screen.findByText('What is the difference?')).toBeVisible();
    const feedback = screen.getByText(answer.message);
    expect(feedback).toBeVisible();
    expect(vi.mocked(HTMLElement.prototype.scrollIntoView).mock.contexts.at(-1)).toBe(feedback);
    expect(navigation().getByText('3 / 10')).toBeVisible();
    expect(field).toHaveFocus();
    expect(field).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Move on' })).toBeNull();
    expect(send).toHaveBeenCalledExactlyOnceWith(practice, 'message', answer.text);
  });

  it('offers a way to move on next to the reply field when resuming older feedback', async () => {
    send.mockResolvedValueOnce(nextPoint);
    await openLesson(answered);
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Move on' }));
    expect(await screen.findByText('What is the difference?')).toBeVisible();
    expect(send).toHaveBeenCalledExactlyOnceWith(answered, 'next', undefined);
  });

  it('still allows manual navigation after feedback that needs a revision', async () => {
    send.mockResolvedValueOnce(answered).mockResolvedValueOnce(nextPoint);
    await openLesson(practice);
    expect(screen.queryByText(yes.message)).not.toBeInTheDocument();
    submit(answer.text);
    const next = await navigation().findByRole('button', { name: 'Next explanation' });
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    expect(await screen.findByText('What is the difference?')).toBeVisible();
    expect(navigation().getByText('3 / 10')).toBeVisible();
    expect(screen.getAllByAltText('Your selected narrator')).toHaveLength(2);
    expect(screen.getByText(answer.message)).toBeVisible();
    expect(send).toHaveBeenLastCalledWith(answered, 'next', undefined);
  });
});
