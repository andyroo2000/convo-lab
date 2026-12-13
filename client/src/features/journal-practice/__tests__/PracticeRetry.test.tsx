import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { JsonRequestError } from '../../../lib/apiClient';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';
import { getPractice, sendPractice } from '../practiceApi';
import PracticeWorkspace from '../PracticeWorkspace';
import type { PracticeSession } from '../types';

vi.mock('../practiceApi');
vi.mock('../useReplyScroll', () => ({ default: () => undefined }));
vi.mock('../usePracticePortraits', () => ({ default: () => ({}) }));

const message = 'もう一度お願いします。';
const original: PracticeSession = {
  id: 'lesson',
  entryId: 'entry',
  analysisId: 'analysis',
  replyRevision: 0,
  version: 4,
  busy: false,
  pendingText: null,
  error: null,
  state: {
    phase: 'feedback',
    lesson: {
      teaching: { title: 'Greetings', explanation: 'Say hello.', examples: [] },
      exercise: { format: 'reply', instruction: 'Say hello.', blocks: [] },
    },
    topics: [{ id: 'one', title: 'Greetings', kind: 'correction', reason: 'Greeting a friend' }],
    topicsReady: true,
    topicIds: ['one'],
    topicIndex: 0,
    turns: [
      { id: 'q', role: 'tutor', kind: 'question', text: 'Say hello.', blocks: [], segments: [] },
    ],
  },
};
const accepted: PracticeSession = {
  ...original,
  version: 6,
  state: {
    ...original.state,
    turns: [
      ...original.state.turns,
      { id: 'sent', role: 'learner', kind: 'clarify', text: message, blocks: [], segments: [] },
      {
        id: 'response',
        role: 'tutor',
        kind: 'feedback',
        text: 'Try こんにちは.',
        blocks: [],
        segments: [],
      },
    ],
  },
};
function openLesson() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PracticeWorkspace ownerId="owner" id="lesson" entryId="entry" />
      </MemoryRouter>
    </QueryClientProvider>
  );
}
async function askTutor() {
  fireEvent.click(await screen.findByLabelText('Practice options'));
  fireEvent.click(screen.getByRole('button', { name: 'Ask your tutor' }));
}
async function interrupt() {
  const view = openLesson();
  await askTutor();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: message } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  expect(screen.getByRole('textbox')).toHaveValue(message);
  return view;
}

beforeEach(() => {
  sessionStorage.clear();
  saveKeyboardMode('device');
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();

      disconnect = vi.fn();
    }
  );
  vi.mocked(getPractice).mockResolvedValue(original);
  vi.mocked(sendPractice).mockRejectedValueOnce(new Error('Offline'));
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('returns to an unfinished answer after a tutor message is canceled', async () => {
  vi.mocked(getPractice).mockResolvedValue({
    ...original,
    state: { ...original.state, phase: 'exercise' },
  });
  openLesson();
  const answer = await screen.findByRole('textbox', { name: 'Your answer' });
  fireEvent.change(answer, { target: { value: 'こんにちは' } });
  await askTutor();
  expect(screen.getByRole('textbox', { name: 'Message your tutor' })).toHaveValue('');
  expect(screen.queryByLabelText('Practice options')).toBeNull();
  expect(screen.queryByText('Keep practicing')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel message' }));
  expect(screen.getByRole('textbox', { name: 'Your answer' })).toHaveValue('こんにちは');
  expect(sendPractice).not.toHaveBeenCalled();
});

it.each(['in place', 'after reopening'])(
  'restores choices and clears only the sent draft on retry %s',
  async (mode) => {
    vi.mocked(sendPractice).mockResolvedValue(accepted);
    const view = await interrupt();
    const [, input] = vi.mocked(sendPractice).mock.calls[0];
    if (mode === 'after reopening') {
      view.unmount();
      openLesson();
      await screen.findByRole('alert');
    }
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Try こんにちは.');
    expect(sendPractice).toHaveBeenLastCalledWith('lesson', input);
    expect(input).not.toHaveProperty('messageStep');
    expect(screen.getAllByText(message)).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Your answer' })).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Finish practice' })).toBeEnabled();
    await askTutor();
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Send message' })).toBeNull();
  }
);

it.each([409, 422, 503])('keeps the draft on a failed retry with status %i', async (status) => {
  vi.mocked(sendPractice).mockRejectedValueOnce(new JsonRequestError('Retry failed', status, null));
  await interrupt();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Retry failed'));
  expect(screen.getByRole('textbox')).toHaveValue(message);
});

it('leaves a changed follow-up draft intact when replaying the original text', async () => {
  vi.mocked(sendPractice).mockResolvedValue(accepted);
  await interrupt();
  sessionStorage.setItem(
    'convolab:journal-practice:owner:lesson:0:q:true',
    JSON.stringify('新しい質問')
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('Try こんにちは.');
  await askTutor();
  expect(screen.getByRole('textbox')).toHaveValue('新しい質問');
});

it('clears a retried answer in the same focused field without asking a new question', async () => {
  vi.mocked(sendPractice).mockResolvedValue(accepted);
  openLesson();
  const answer = await screen.findByRole('textbox', { name: 'Your answer' });
  fireEvent.change(answer, { target: { value: message } });
  fireEvent.click(screen.getByRole('button', { name: 'Send answer' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  expect(answer).toHaveValue(message);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  answer.focus();
  await screen.findByText('Try こんにちは.');
  expect(answer).toHaveFocus();
  const [, sent] = vi.mocked(sendPractice).mock.calls[0];
  expect(sent).not.toHaveProperty('answerStep');
  expect(sendPractice).toHaveBeenLastCalledWith('lesson', sent);
  expect(screen.getByRole('textbox', { name: 'Your answer' })).toHaveValue('');
});
