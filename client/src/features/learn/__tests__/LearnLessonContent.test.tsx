import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LearnQuestion, LearnReference } from '../LearnLessonContent';
import { LearnExchange, LearnHistory } from '../LearnTranscript';
import type { LearnLesson, LearnSession, LearnTurn } from '../types';

const lesson: LearnLesson = {
  id: 'rashii',
  title: 'らしい',
  subtitle: 'Two uses',
  source: 'Quartet 1',
  reference: 'A quick reference',
  checkCount: 4,
  exerciseCount: 6,
};
const session: LearnSession = {
  id: 'session',
  lessonId: 'rashii',
  version: 1,
  busy: false,
  updatedAt: '',
  state: { phase: 'check', index: 1, answered: false, turns: [] },
  prompt: {
    id: 'contrast',
    prompt: 'Someone says「今日は春らしいね」。What are they saying about today?',
    teaching: {
      title: 'There’s another use of らしい.',
      explanation: 'This describes a typical quality.',
      example: {
        japanese: '今日は暖かくて、春らしいね。',
        english: 'It’s warm today—very springlike.',
      },
    },
  },
};

describe('Conversational lesson steps', () => {
  it('shows the reference and source without another disclosure inside the modal', () => {
    render(<LearnReference lesson={lesson} />);
    expect(screen.getByText(lesson.subtitle)).toBeVisible();
    expect(screen.getByText(lesson.reference)).toBeVisible();
    expect(screen.getByText(lesson.source)).toBeVisible();
    expect(screen.queryByText('Quick reference')).not.toBeInTheDocument();
  });

  it('keeps the current explanation, example and self-contained question visible together', () => {
    render(<LearnQuestion session={session} lesson={lesson} />);
    expect(screen.getByRole('heading', { name: 'There’s another use of らしい.' })).toBeVisible();
    expect(screen.getByText('This describes a typical quality.')).toBeVisible();
    expect(screen.getByText('今日は暖かくて、春らしいね。')).toBeVisible();
    expect(
      screen.getByText('Someone says「今日は春らしいね」。What are they saying about today?')
    ).toBeVisible();
    expect(screen.queryByText(/Understanding check/)).not.toBeInTheDocument();
    expect(screen.queryByText(/The idea behind/)).not.toBeInTheDocument();
  });

  it('keeps workbook source references without showing a teaching answer alongside the exercise', () => {
    const exercise: LearnSession = {
      ...session,
      state: { ...session.state, phase: 'exercise', index: 0 },
      prompt: {
        id: 'rumor',
        prompt: 'うわさでは、＿＿＿＿らしい。',
        instruction: 'Complete the sentence.',
        source: 'Workbook p. 14 · §4.1 (1)',
        sourceAudio: { url: '/rumor.mp3', label: 'Workbook audio' },
      },
    };
    render(<LearnQuestion session={exercise} lesson={lesson} />);
    expect(screen.getByText('うわさでは、＿＿＿＿らしい。')).toBeVisible();
    expect(screen.getByText('Complete the sentence.')).toBeVisible();
    expect(screen.getByText('Workbook p. 14 · §4.1 (1)')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Play Workbook audio' })).toBeEnabled();
    expect(screen.queryByText('This describes a typical quality.')).not.toBeInTheDocument();
  });

  it('retains teaching context in history and hides old redundant check labels', () => {
    render(
      <LearnExchange
        showPrompt
        turn={{
          id: 'answer',
          stepKey: 'check:1',
          kind: 'answer',
          text: 'Springlike.',
          message: 'Yes.',
          segments: [],
          prompt: { ...session.prompt!, source: 'Understanding check · ConvoLab' },
        }}
      />
    );
    expect(screen.getByText('This describes a typical quality.')).toBeVisible();
    expect(screen.getByText('Springlike.')).toBeVisible();
    expect(screen.queryByText('Understanding check · ConvoLab')).not.toBeInTheDocument();
  });

  it('shows one prompt for consecutive historical replies and omits the current step', async () => {
    const earlier: LearnTurn = {
      id: 'old',
      stepKey: 'check:1',
      kind: 'clarify',
      text: 'Why?',
      message: 'Because.',
      segments: [],
      prompt: session.prompt,
    };
    render(
      <LearnHistory
        stepKey="review:1:1"
        turns={[
          earlier,
          { ...earlier, id: 'second', text: 'Again?', message: 'Another example.' },
          { ...earlier, id: 'current', stepKey: 'review:1:1', text: 'In review.' },
        ]}
      />
    );
    expect(screen.queryByText('Why?')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Earlier questions and feedback'));
    expect(await screen.findByText('Why?')).toBeVisible();
    expect(screen.getByText('Another example.')).toBeVisible();
    expect(screen.getAllByText('This describes a typical quality.')).toHaveLength(1);
    expect(screen.queryByText('In review.')).not.toBeInTheDocument();
  });

  it('keeps annotated answers interactive in their learner bubble', () => {
    render(
      <LearnExchange
        turn={{
          id: 'edit',
          stepKey: 'exercise:0',
          kind: 'answer',
          text: 'に',
          message: 'Try a different particle.',
          segments: [
            {
              kind: 'correction',
              text: 'に',
              reading: 'に',
              replacement: 'で',
              suggestion: 'で',
              suggestionReading: 'で',
              explanation: 'Location of an action.',
              explanationReading: null,
            },
          ],
        }}
      />
    );
    const edit = screen.getByRole('button', { name: /Correction: Replace に with で/ });
    expect(screen.getByLabelText('Your annotated answer')).toContainElement(edit);
    fireEvent.click(edit);
    expect(screen.getByRole('dialog', { name: 'Correction' })).toBeVisible();
  });
});
