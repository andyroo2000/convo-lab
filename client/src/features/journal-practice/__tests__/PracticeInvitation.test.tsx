import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PracticeInvitation from '../PracticeInvitation';
import { getPractice, preparePractice } from '../practiceApi';
import type { PracticeSession } from '../types';

vi.mock('../practiceApi');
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
          <PracticeInvitation ownerId="learner" entryId="entry" analysisId={analysisId} />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  );
  const utils = render(view('analysis'));
  return { client, changeAnalysis: () => utils.rerender(view('revision')) };
}

beforeEach(() => {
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
  expect(screen.getByRole('button', { name: 'Opening…' })).toBeDisabled();
  finish(session);
  expect(await screen.findByRole('checkbox')).toHaveAccessibleName(/Adjective endings/);
  expect(preparePractice).toHaveBeenCalledTimes(1);
});

it('reuses a finished preparation and warms a revised analysis independently', async () => {
  vi.mocked(preparePractice).mockResolvedValue(session);
  const { client, changeAnalysis } = invitation();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Choose practice topics' }));
  await screen.findByRole('checkbox');
  expect(preparePractice).toHaveBeenCalledTimes(1);
  changeAnalysis();
  expect(preparePractice).toHaveBeenLastCalledWith('entry', 'revision');
  expect(screen.queryByRole('checkbox')).toBeNull();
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
