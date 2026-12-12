import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { navigation, openLesson, refresh, reply, saved, send } from './learnLessonFixture';
import type { LearnSession, LearnTurn } from '../types';

const answer: LearnTurn = {
  id: 'first',
  stepKey: 'exercise:0',
  kind: 'answer',
  text: 'An answer',
  message: 'First feedback',
  segments: [],
};

const clarification: LearnTurn = {
  ...answer,
  id: 'second',
  kind: 'clarify',
  text: 'Why?',
  message: 'More explanation',
};

function expectSingleAction(name: string) {
  expect(screen.getAllByRole('button', { name })).toHaveLength(1);
  expect(navigation().getByRole('button', { name })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /I understand/ })).toBeNull();
}

describe('Lesson chat actions', () => {
  it('keeps one advance action in the header before and after a clarification', async () => {
    const turn = { ...clarification, stepKey: 'check:0' };
    send.mockResolvedValueOnce({ ...saved, version: 2, state: { ...saved.state, turns: [turn] } });
    await openLesson();
    expectSingleAction('Next explanation');
    fireEvent.change(reply(), { target: { value: turn.text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(navigation().getByRole('button', { name: 'Next explanation' })).toBeEnabled()
    );
    expect(screen.getByText(turn.message)).toBeInTheDocument();
    expectSingleAction('Next explanation');
    expect(send).toHaveBeenCalledExactlyOnceWith(saved, 'message', turn.text);
  });

  it('restores a failed message and shows the retried exchange exactly once', async () => {
    const question: LearnSession = { ...saved, state: { ...saved.state, phase: 'exercise' } };
    refresh.mockResolvedValueOnce(question);
    send.mockRejectedValueOnce(new Error('Tutor unavailable')).mockResolvedValueOnce({
      ...question,
      version: 2,
      state: { ...question.state, answered: true, turns: [answer] },
    });
    await openLesson(question);
    fireEvent.change(reply(), { target: { value: answer.text } });
    fireEvent.keyDown(reply(), { key: 'Enter' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Tutor unavailable');
    expect(reply()).toHaveValue(answer.text);
    expect(screen.queryByText(answer.text, { selector: 'p' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(navigation().getByRole('button', { name: 'Next question' })).toBeEnabled()
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(reply()).toHaveValue('');
    expect(screen.getAllByText(answer.text)).toHaveLength(1);
    expect(screen.getAllByText(answer.message)).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith(question, 'message', answer.text);
  });

  it('keeps a workbook question locked when the learner only asked for clarification', async () => {
    await openLesson({
      ...saved,
      state: { ...saved.state, phase: 'exercise', turns: [clarification] },
    });
    expect(screen.getByText(clarification.message)).toBeInTheDocument();
    expect(navigation().getByRole('button', { name: 'Next question' })).toBeDisabled();
    expect(reply()).toBeEnabled();
  });

  it('keeps one enabled action outside the original answer and subsequent feedback', async () => {
    await openLesson({
      ...saved,
      state: { ...saved.state, phase: 'exercise', answered: true, turns: [answer, clarification] },
    });
    expect(screen.getByText(answer.message)).toBeInTheDocument();
    expect(screen.getByText(clarification.message)).toBeInTheDocument();
    expectSingleAction('Next question');
  });

  it.each([true, false])('gates finishing the final question on answered=%s', async (answered) => {
    await openLesson({
      ...saved,
      state: { ...saved.state, phase: 'exercise', index: 5, answered },
    });
    const finish = navigation().getByRole('button', { name: 'Finish set' });
    if (answered) expect(finish).toBeEnabled();
    else expect(finish).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Next question' })).toBeNull();
  });
});
