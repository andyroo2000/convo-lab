import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';
import PracticeInteraction from '../PracticeInteraction';
import { canSkipPoint } from '../practiceProgress';
import type { PracticeSession } from '../types';

const session: PracticeSession = {
  id: 'session',
  entryId: 'entry',
  analysisId: 'analysis',
  version: 1,
  replyRevision: 0,
  busy: false,
  error: null,
  pendingText: null,
  state: {
    phase: 'exercise',
    topics: [],
    topicsReady: true,
    topicIds: ['one', 'two'],
    topicIndex: 0,
    lesson: null,
    turns: [
      { id: 'q', role: 'tutor', kind: 'question', text: 'Try this.', blocks: [], segments: [] },
    ],
  },
};

function mount(
  phase: PracticeSession['state']['phase'],
  { topicIndex = 0, startMessage = false } = {}
) {
  const send = vi.fn().mockResolvedValue(session);
  const current = { ...session, state: { ...session.state, phase, topicIndex } };
  const Panel = () => {
    const [message, setMessage] = useState(startMessage);
    return (
      <PracticeInteraction
        session={current}
        ownerId="owner"
        workflow={{ send, busy: false }}
        message={message}
        setMessage={setMessage}
      />
    );
  };
  return { send, ...render(<Panel />) };
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
  sessionStorage.clear();
  saveKeyboardMode('device');
});

it('gives a direct question the answer bar alone', async () => {
  const { send } = mount('exercise');
  const input = screen.getByRole('textbox', { name: 'Your answer' });
  expect(screen.queryByRole('button')).toBeNull();
  fireEvent.change(input, { target: { value: '今日です。' } });
  click('Send answer');
  await waitFor(() => expect(input).toHaveValue(''));
  expect(send).toHaveBeenCalledExactlyOnceWith('answer', { text: '今日です。' });
});

it.each([0, 1])('accepts a revised answer after feedback at index %i', async (topicIndex) => {
  const { send } = mount('feedback', { topicIndex });
  const field = screen.getByRole('textbox', { name: 'Your answer' });
  fireEvent.change(field, { target: { value: 'クッキーをください。' } });
  click('Send answer');
  await waitFor(() => expect(field).toHaveValue(''));
  expect(send).toHaveBeenCalledExactlyOnceWith('answer', { text: 'クッキーをください。' });
});

it('preserves a follow-up after closing, escaping and reloading until sent', async () => {
  const openMessage = () => mount('feedback', { startMessage: true });
  const view = openMessage();
  const draft = 'もう一度お願いします。';
  const input = screen.getByRole('textbox', { name: 'Message your tutor' });
  expect(input).toHaveFocus();
  expect(screen.queryByText('Keep practicing')).toBeNull();
  fireEvent.change(input, { target: { value: draft } });
  click('Cancel message');
  expect(screen.getByRole('textbox', { name: 'Your answer' })).toHaveValue('');
  expect(screen.getByRole('textbox', { name: 'Your answer' })).toBeVisible();
  expect(view.send).not.toHaveBeenCalled();
  view.unmount();
  const reopened = openMessage();
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(screen.getByRole('textbox', { name: 'Your answer' })).toBeVisible();
  expect(reopened.send).not.toHaveBeenCalled();
  reopened.unmount();
  const sent = openMessage();
  expect(screen.getByRole('textbox')).toHaveValue(draft);
  click('Send message');
  await screen.findByRole('textbox', { name: 'Your answer' });
  expect(sent.send).toHaveBeenCalledExactlyOnceWith('message', { text: draft });
  sent.unmount();
  openMessage();
  expect(screen.getByRole('textbox')).toHaveValue('');
});

it('offers just one action to begin the exercise after the explanation', () => {
  const { send } = mount('explanation');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  click('Start exercise');
  expect(send).toHaveBeenCalledExactlyOnceWith('ready');
});

it('allows the next point from feedback or after a correct answer on the current point', () => {
  const { state } = session;
  const [question] = state.turns;
  const turns = [
    question,
    { ...question, id: 'a', role: 'learner' as const, kind: 'answer', text: '今日です。' },
    { ...question, id: 'correct', kind: 'correct', text: '正解！' },
    { ...question, id: 'q2' },
  ];
  expect(canSkipPoint(state)).toBe(false);
  expect(canSkipPoint({ ...state, turns })).toBe(true);
  expect(canSkipPoint({ ...state, turns, topicIndex: 1 })).toBe(false);
  expect(canSkipPoint({ ...state, phase: 'feedback' })).toBe(true);
  expect(canSkipPoint({ ...state, topicIndex: 1, phase: 'feedback' })).toBe(false);
  expect(canSkipPoint({ ...state, turns, phase: 'explanation' })).toBe(false);
});
