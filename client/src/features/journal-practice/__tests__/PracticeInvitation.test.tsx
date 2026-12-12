import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PracticeInvitation from '../PracticeInvitation';
import PracticeWorkspace from '../PracticeWorkspace';
import { getPractice, preparePractice, sendPractice } from '../practiceApi';
import type { PracticeSession } from '../types';

vi.mock('../practiceApi');
vi.mock('../usePracticePortraits', () => ({ default: () => ({}) }));
vi.mock('../../learn/useLearnTutor', () => ({ default: () => undefined }));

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
    phase: 'topics',
    topicsReady: true,
    topicIds: [],
    topicIndex: 0,
    lesson: null,
    turns: [],
    topics: [{ id: 'point', title: 'Adjective endings', reason: 'Past tense', kind: 'correction' }],
  },
};

function invitation() {
  const client = new QueryClient();
  const view = (analysisId: string) => (
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Routes>
            <Route
              path="/"
              element={
                <PracticeInvitation ownerId="learner" entryId="entry" analysisId={analysisId} />
              }
            />
            <Route
              path="/app/journal/entry/practice/session"
              element={<PracticeWorkspace ownerId="learner" id="session" entryId="entry" />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  );
  const utils = render(view('analysis'));
  return { client, changeAnalysis: () => utils.rerender(view('revision')) };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.resetAllMocks();
  vi.mocked(getPractice).mockResolvedValue(session);
});

it('warms silently and joins an in-flight preparation on a quick tap', async () => {
  let finish!: (result: PracticeSession) => void;
  vi.mocked(preparePractice).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  invitation();
  expect(preparePractice).toHaveBeenCalledTimes(1);
  expect(getPractice).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  expect(screen.getByRole('status')).toHaveTextContent('Finding points to practice…');
  finish(session);
  expect(await screen.findByRole('checkbox')).toHaveAccessibleName(/Adjective endings/);
  expect(preparePractice).toHaveBeenCalledTimes(1);
});

it('reuses a finished preparation and warms a revised analysis independently', async () => {
  vi.mocked(preparePractice).mockResolvedValue(session);
  const { client, changeAnalysis } = invitation();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByRole('status')).toBeNull();
  changeAnalysis();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(preparePractice).toHaveBeenLastCalledWith('entry', 'revision');
  expect(getPractice).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  await screen.findByRole('checkbox');
  expect(preparePractice).toHaveBeenCalledTimes(2);
});

it('keeps background failures quiet and retries when practice is requested', async () => {
  vi.mocked(preparePractice).mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(session);
  const { client } = invitation();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  await screen.findByRole('checkbox');
  expect(preparePractice).toHaveBeenCalledTimes(2);
});

it('opens a completed session directly without silently restarting it', async () => {
  vi.mocked(preparePractice).mockResolvedValue(session);
  vi.mocked(getPractice).mockResolvedValue({
    ...session,
    state: { ...session.state, phase: 'complete' },
  });
  const { client } = invitation();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  expect(await screen.findByRole('button', { name: 'Practice again' })).toBeEnabled();
  expect(sendPractice).not.toHaveBeenCalled();
});

it('does not open a newly revised entry when the previous request finishes', async () => {
  let finish!: (result: PracticeSession) => void;
  vi.mocked(preparePractice)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    )
    .mockResolvedValue(session);
  const { client, changeAnalysis } = invitation();
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  changeAnalysis();
  finish(session);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByRole('button', { name: 'Choose practice topics' })).toBeEnabled();
  expect(getPractice).not.toHaveBeenCalled();
});

it('replaces the picker on submit and restores the selected points on failure', async () => {
  vi.mocked(preparePractice).mockResolvedValue(session);
  let finish!: (result: PracticeSession) => void;
  vi.mocked(sendPractice).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const { client } = invitation();
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  fireEvent.click(await screen.findByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('Your tutor is preparing your practice…');
  finish({ ...session, busy: true, version: 2 });
  await waitFor(() =>
    expect(client.getQueryData(['journal-practice', 'learner', 'session'])).toMatchObject({
      busy: true,
    })
  );
  expect(screen.getByRole('status')).toHaveTextContent('Your tutor is preparing your practice…');
  expect(screen.queryByRole('button', { name: 'Start practice' })).toBeNull();
  client.setQueryData(['journal-practice', 'learner', 'session'], {
    ...session,
    version: 3,
    error: 'Please retry.',
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry.');
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByRole('checkbox')).toBeChecked();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
});
