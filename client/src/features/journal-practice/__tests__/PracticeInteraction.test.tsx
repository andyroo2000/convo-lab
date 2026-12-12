import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';
import PracticeInteraction from '../PracticeInteraction';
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
    topicIds: [],
    topicIndex: 0,
    lesson: null,
    turns: [
      { id: 'q', role: 'tutor', kind: 'question', text: 'Try this.', blocks: [], segments: [] },
    ],
  },
};

function mount(phase: PracticeSession['state']['phase']) {
  const send = vi.fn().mockResolvedValue(session);
  const current = { ...session, state: { ...session.state, phase } };
  const Panel = () => {
    const [message, setMessage] = useState(false);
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

it('shows two feedback choices without a composer and advances to the next point', () => {
  const { send } = mount('feedback');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getAllByRole('button')).toHaveLength(2);
  click('Let’s move on');
  expect(send).toHaveBeenCalledExactlyOnceWith('next');
});

it('preserves a follow-up after closing, escaping and reloading until sent', async () => {
  const view = mount('feedback');
  click('Say something else');
  const draft = 'もう一度お願いします。';
  const input = screen.getByRole('textbox', { name: 'Message your tutor' });
  expect(input).toHaveFocus();
  fireEvent.change(input, { target: { value: draft } });
  click('Back to choices');
  expect(screen.queryByRole('textbox')).toBeNull();
  click('Say something else');
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(view.send).not.toHaveBeenCalled();
  view.unmount();
  const { send } = mount('feedback');
  click('Say something else');
  expect(screen.getByRole('textbox')).toHaveValue(draft);
  click('Send message');
  await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
  expect(send).toHaveBeenCalledExactlyOnceWith('message', { text: draft });
  click('Say something else');
  expect(screen.getByRole('textbox')).toHaveValue('');
});

it('keeps the explanation choices separate from the feedback actions', () => {
  const { send } = mount('explanation');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getAllByRole('button')).toHaveLength(2);
  click('I understand');
  expect(send).toHaveBeenCalledExactlyOnceWith('ready');
});
