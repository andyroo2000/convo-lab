import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PracticeControls from '../PracticeControls';
import PracticeTranscript from '../PracticeTranscript';
import type { PracticeTurn } from '../types';

it('presents a reviewed confirmation and the next exercise together, with a way to move on', () => {
  const turns: PracticeTurn[] = [
    {
      id: 'receipt',
      role: 'tutor',
      kind: 'correct',
      text: '正解[せいかい]！',
      blocks: [],
      segments: [],
    },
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
  expect(screen.getByRole('status')).toHaveTextContent('正解');
  expect(screen.getByText('Describe yesterday’s dinner.')).toBeVisible();
  expect(screen.queryByText('Another example, please')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Let’s move on' }));
  expect(send).toHaveBeenCalledWith('next');
});
