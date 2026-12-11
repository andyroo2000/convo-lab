import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PracticeControls from '../PracticeControls';
import PracticeTranscript from '../PracticeTranscript';
import type { PracticeTurn } from '../types';

const answer: PracticeTurn = {
  id: 'answer',
  role: 'learner',
  kind: 'answer',
  text: '昨日は図書館に行きました。',
  blocks: [],
  segments: [],
};
const receipt: PracticeTurn = {
  id: 'receipt',
  role: 'tutor',
  kind: 'correct',
  text: '正解[せいかい]！',
  blocks: [],
  segments: [],
};

it('pins the emoji to the answer and introduces the next exercise with the note', () => {
  const turns: PracticeTurn[] = [
    answer,
    { ...receipt, reinforcement: 'に marks the destination.' },
    {
      id: 'next',
      role: 'tutor',
      kind: 'question',
      text: 'Describe yesterday’s dinner.',
      blocks: [],
      segments: [],
    },
  ];
  const send = vi.fn();
  render(
    <>
      <PracticeTranscript turns={turns} portraits={{}} />
      <PracticeControls
        phase="exercise"
        hasReviewedMatch
        busy={false}
        send={send}
        onMessage={vi.fn()}
      />
    </>
  );
  const status = screen.getByRole('status');
  expect(status).toHaveAttribute('id', receipt.id);
  expect(status).toHaveTextContent('Correct');
  expect(screen.getByText('That’s right, に marks the destination.')).toBeVisible();
  expect(screen.getByText('Now try this one.')).toBeVisible();
  expect(status).not.toHaveTextContent('destination');
  expect(screen.queryByText('いいですね！')).toBeNull();
  expect(screen.getByText(answer.text)).toBeVisible();
  expect(screen.getAllByRole('img', { name: 'Your tutor' })).toHaveLength(1);
  expect(screen.queryByText('正解')).toBeNull();
  expect(screen.getByText('Describe yesterday’s dinner.')).toBeVisible();
  expect(screen.queryByText('Another example, please')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Let’s move on' }));
  expect(send).toHaveBeenCalledWith('next');
});

it('shows just the reaction when the tutor accepts an alternative or the note is absent', () => {
  render(<PracticeTranscript turns={[answer, receipt]} portraits={{}} />);
  expect(screen.getByRole('status')).toHaveTextContent(/^Correct\p{Extended_Pictographic}/u);
  expect(screen.queryByText('Now try this one.')).toBeNull();
  expect(screen.queryByRole('img', { name: 'Your tutor' })).toBeNull();
});

it('leaves feedback and a standalone confirmation in their own tutor bubbles', () => {
  const correction = { ...receipt, id: 'feedback', kind: 'feedback', text: 'Try に here.' };
  render(<PracticeTranscript turns={[answer, correction, receipt]} portraits={{}} />);
  expect(screen.getByRole('status')).toHaveTextContent('正解');
  expect(screen.getByText(correction.text)).toBeVisible();
  expect(screen.getAllByRole('img', { name: 'Your tutor' })).toHaveLength(2);
  expect(screen.queryByText('いいですね！')).toBeNull();
});

const question = { ...receipt, id: 'question', kind: 'question', text: 'Say hello.' };
const reviewed = { ...receipt, reinforcement: 'Use に for destinations.' };

it('retains a standalone note through a retry and folds it into the arriving tutor question', () => {
  const turns = [answer, reviewed];
  const view = render(<PracticeTranscript turns={turns} portraits={{}} />);
  const note = 'That’s right. Use に for destinations.';
  expect(screen.getByText(note)).toBeVisible();
  expect(screen.queryByText('Now try this one.')).toBeNull();
  const emoji = screen.getByRole('status').textContent;
  view.rerender(<PracticeTranscript turns={[...turns, question]} portraits={{}} />);
  expect(screen.getByRole('status')).toHaveTextContent(emoji!);
  expect(screen.getByText(note)).toBeVisible();
  expect(screen.getByText(question.text)).toBeVisible();
  expect(screen.getAllByRole('img', { name: 'Your tutor' })).toHaveLength(1);
});

it('keeps an existing intro and the original instruction and example exactly once', () => {
  const accepted = { ...receipt, reinforcement: 'That’s right, に marks the destination.' };
  const next = {
    ...question,
    text: 'Now try this one. Say hello.',
    blocks: [{ speaker: '', text: 'こんにちは。', translation: 'Hello.' }],
  };
  render(<PracticeTranscript turns={[answer, accepted, next]} portraits={{}} />);
  expect(screen.getByText(accepted.reinforcement)).toBeVisible();
  expect(screen.getByText(/Now try this one/)).toHaveTextContent(next.text);
  expect(screen.getByText('こんにちは。')).toBeVisible();
});

function correctTurns() {
  return [1, 2, 3, 4, 5, 6].flatMap((id) => [
    { ...answer, id: `${id}-learner`, text: `Answer ${id}` },
    { ...reviewed, id: `${id}-tutor` },
  ]);
}

it('matches the native reaction sequence, including after a remount', () => {
  const turns = correctTurns();
  const emojis = () =>
    screen.getAllByRole('status').map((node) => node.textContent?.replace('Correct', ''));
  const expected = ['🙌', '💕', '❤️', '💮', '💚', '💕'];
  const view = render(<PracticeTranscript turns={turns} portraits={{}} />);
  expect(emojis()).toEqual(expected);
  view.unmount();
  render(<PracticeTranscript turns={turns} portraits={{}} />);
  expect(emojis()).toEqual(expected);
});

it('shows only a final approved pair on completion, never an abandoned question', () => {
  const turns = correctTurns();
  const view = render(<PracticeTranscript complete turns={turns} portraits={{}} />);
  expect(screen.getByRole('status')).toHaveTextContent('💕');
  expect(screen.getByText('Answer 6')).toBeVisible();
  expect(screen.getByText('That’s right. Use に for destinations.')).toBeVisible();
  expect(screen.queryByText('Answer 5')).toBeNull();
  view.rerender(<PracticeTranscript complete turns={[...turns, question]} portraits={{}} />);
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.queryByText(question.text)).toBeNull();
});
