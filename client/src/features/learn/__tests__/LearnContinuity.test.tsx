import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, onTestFinished } from 'vitest';
import { navigation, openLesson, options, reply, saved, send } from './learnLessonFixture';
import type { LearnSession, LearnTurn } from '../types';

function explanation(index: number, version: number): LearnSession {
  return {
    ...saved,
    version,
    state: { ...saved.state, index },
    prompt: {
      id: `example-${index}`,
      prompt: 'What does this mean?',
      source: 'Understanding check · ConvoLab',
      teaching: {
        title: `Example ${index}`,
        explanation: 'This describes a typical quality.',
        example: { japanese: '春らしいね。', english: 'It’s springlike.' },
      },
    },
  };
}

const next = () => fireEvent.click(navigation().getByRole('button', { name: 'Next explanation' }));

describe('Continuous Learn conversations', () => {
  it('keeps silent explanations, their examples and one transition per new point', async () => {
    send.mockResolvedValueOnce(explanation(1, 2)).mockResolvedValueOnce(explanation(2, 3));
    await openLesson(explanation(0, 1));
    next();
    await screen.findByText('Example 1');
    next();
    await screen.findByText('Example 2');
    expect(screen.getAllByText('What does this mean?')).toHaveLength(3);
    expect(screen.getAllByText('春らしいね。')).toHaveLength(3);
    expect(screen.getAllByText(/let’s take a look at the next point/)).toHaveLength(2);
    expect(screen.getByText('Point 1 of 4')).toBeVisible();
    expect(screen.getByText('Point 3 of 4')).toBeVisible();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(reply()).toBeEnabled();
  });

  it('renders a saved prompt only once before its historical exchanges on resume', async () => {
    const earlier: LearnTurn = {
      id: 'first',
      kind: 'clarify',
      stepKey: 'check:0',
      text: 'Springlike?',
      message: 'Yes.',
      segments: [],
      prompt: explanation(0, 1).prompt,
    };
    const current = explanation(1, 4);
    current.state.turns = [
      earlier,
      { ...earlier, id: 'another', text: 'Why?', message: 'It’s typical of spring.' },
      { ...earlier, id: 'now', stepKey: 'check:1', text: 'In review.', prompt: current.prompt },
    ];
    await openLesson(current);
    expect(screen.getAllByText('Example 0')).toHaveLength(1);
    expect(screen.getAllByText('Example 1')).toHaveLength(1);
    expect(screen.getByText('Springlike?')).toBeVisible();
    expect(screen.getByText('It’s typical of spring.')).toBeVisible();
    expect(screen.getAllByText('In review.')).toHaveLength(1);
    expect(screen.queryByText('Understanding check · ConvoLab')).not.toBeInTheDocument();
    expect(screen.queryByText(/let’s take a look at the next point/)).not.toBeInTheDocument();
  });

  it('includes steps learned elsewhere on refetch and removes history after a remote restart', async () => {
    const cache = await openLesson(explanation(0, 1));
    const key = ['learn-session', 'owner', saved.lessonId];
    const refreshed = explanation(0, 4);
    refreshed.state.turns = [
      {
        id: 'new',
        stepKey: 'check:1',
        kind: 'clarify',
        text: 'Why?',
        message: 'This is how it works.',
        segments: [],
        prompt: explanation(1, 2).prompt,
      },
    ];
    cache.setQueryData(key, refreshed);
    expect(await screen.findByText('This is how it works.')).toBeVisible();
    expect(screen.getByText('Example 1')).toBeVisible();
    cache.setQueryData(key, explanation(0, 5));
    await waitFor(() => expect(screen.queryByText('Example 1')).not.toBeInTheDocument());
    expect(screen.getAllByText('Example 0')).toHaveLength(1);
  });

  it('keeps the active point last without stale transitions when revisiting explanations', async () => {
    const titles = () =>
      screen.getAllByRole('heading', { name: /^Example/ }).map((h) => h.textContent);
    const previous = () =>
      fireEvent.click(options().getByRole('button', { name: 'Previous explanation' }));
    send
      .mockResolvedValueOnce(explanation(1, 2))
      .mockResolvedValueOnce(explanation(2, 3))
      .mockResolvedValueOnce(explanation(1, 4))
      .mockResolvedValueOnce(explanation(0, 5))
      .mockResolvedValueOnce(explanation(1, 6));
    await openLesson(explanation(0, 1));
    next();
    await screen.findByText('Example 1');
    next();
    await screen.findByText('Example 2');
    expect(titles()).toEqual(['Example 0', 'Example 1', 'Example 2']);
    previous();
    await waitFor(() => expect(titles()).toEqual(['Example 0', 'Example 2', 'Example 1']));
    expect(screen.queryByText(/let’s take a look at the next point/)).not.toBeInTheDocument();
    previous();
    await waitFor(() => expect(titles()).toEqual(['Example 2', 'Example 1', 'Example 0']));
    next();
    await waitFor(() => expect(titles()).toEqual(['Example 2', 'Example 0', 'Example 1']));
  });

  it('drops earlier prompts on a confirmed restart in the same session', async () => {
    const { showModal, close } = HTMLDialogElement.prototype;
    onTestFinished(() => {
      Object.assign(HTMLDialogElement.prototype, { showModal, close });
    });
    HTMLDialogElement.prototype.showModal = function showModalInTest() {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function closeInTest() {
      this.open = false;
    };
    send.mockResolvedValueOnce(explanation(1, 2)).mockResolvedValueOnce(explanation(0, 3));
    await openLesson(explanation(0, 1));
    next();
    await screen.findByText('Example 1');
    fireEvent.click(options().getByRole('button', { name: 'Start this lesson over' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
    await waitFor(() => expect(screen.queryByText('Example 1')).not.toBeInTheDocument());
    expect(screen.getAllByText('Example 0')).toHaveLength(1);
  });
});
