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

it('pairs the reaction and reviewed note with the answer while preserving the next exercise', () => {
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
  expect(status).toHaveTextContent('に marks the destination.');
  expect(status).toHaveTextContent('いいですね！');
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
  expect(screen.getByRole('status')).toHaveTextContent(/^Correct\. いいですね！$/);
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
