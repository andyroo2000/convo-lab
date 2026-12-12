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
    lesson: null,
    topics: [],
    topicsReady: true,
    topicIds: [],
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
      { id: 'sent', role: 'learner', kind: 'message', text: message, blocks: [], segments: [] },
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
async function interrupt() {
  const view = openLesson();
  fireEvent.click(await screen.findByRole('button', { name: 'Say something else' }));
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

it.each(['in place', 'after reopening'])(
  'restores choices and clears only the sent draft on retry %s',
  async (mode) => {
    vi.mocked(sendPractice).mockResolvedValue(accepted);
    const view = await interrupt();
    const [, input] = vi.mocked(sendPractice).mock.calls[0];
    if (mode === 'after reopening') {
      view.unmount();
      openLesson();
      await screen.findByRole('button', { name: 'Say something else' });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Try こんにちは.');
    expect(sendPractice).toHaveBeenLastCalledWith('lesson', input);
    expect(input).not.toHaveProperty('messageStep');
    expect(screen.getAllByText(message)).toHaveLength(1);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Let’s move on' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Say something else' }));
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
  fireEvent.click(screen.getByRole('button', { name: 'Say something else' }));
  expect(screen.getByRole('textbox')).toHaveValue('新しい質問');
});
