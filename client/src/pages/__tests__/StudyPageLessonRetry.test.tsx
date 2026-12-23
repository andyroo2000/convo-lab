import { fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { beginClozeActivity } from '../../lib/clozeActivityApi';
import {
  actOnClozePilot,
  beginClozePilot,
  type ClozePilotAttempt,
  type ClozePilotResponse,
} from '../../lib/clozePilotApi';
import {
  baseCard,
  getStudyPageTestState,
  renderStudyPage,
  setUpStudyPageTest,
} from './studyPageTestHarness';
import useClozePilot from '../../hooks/useClozePilot';

vi.mock('../../lib/clozeActivityApi', () => ({ beginClozeActivity: vi.fn() }));
vi.mock('../../lib/clozePilotApi', () => ({ beginClozePilot: vi.fn(), actOnClozePilot: vi.fn() }));

const { startStudySessionMock, startStudyLessonMock, mutateAsyncMock } = getStudyPageTestState();
const overview = {
  dueCount: 0,
  newCount: 1,
  learningCount: 0,
  reviewCount: 0,
  suspendedCount: 0,
  totalCards: 1,
};
const card = {
  ...baseCard,
  noteId: null,
  clozeTargetId: 'target',
  cardType: 'cloze' as const,
  state: { ...baseCard.state, queueState: 'new' as const },
  prompt: { clozeText: '試合を{{c1::延期しました}}。' },
  answer: { restoredText: '試合を延期しました。', meaning: 'postpone' },
};
const dueCard = { ...card, state: baseCard.state };

const response = (id: string, status: ClozePilotAttempt['status']): ClozePilotResponse => ({
  target: { id: 'target', sense: 'postpone', timeZone: 'UTC', cards: [] },
  attempt: {
    id,
    contextId: 'example',
    status,
    card: id === 'review' ? dueCard : card,
    initialLearning: id === 'initial',
    practice: id !== 'initial' && id !== 'review',
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  setUpStudyPageTest();
  startStudyLessonMock.mockResolvedValue({ overview, cards: [card] });
  startStudySessionMock.mockResolvedValue({ overview, cards: [] });
  vi.mocked(beginClozePilot).mockResolvedValue(response('initial', 'revealed'));
  vi.mocked(beginClozeActivity).mockImplementation(async (_, id) => response(id, 'started'));
  vi.mocked(actOnClozePilot).mockImplementation(async (_, id, action) => {
    if (action === 'reveal') return response(id, 'revealed');
    return response(id, id === 'initial' ? 'graded' : 'practice');
  });
});

async function rate(grade: string) {
  const reveal = await screen.findByRole('button', { name: 'Reveal answer' }, { timeout: 3000 });
  expect(screen.queryByText('Lesson complete')).not.toBeInTheDocument();
  expect(screen.queryByText('postpone')).not.toBeInTheDocument();
  await userEvent.click(reveal);
  const button = await screen.findByRole('button', { name: grade });
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(button).toBeDisabled();
}

async function startQuiz() {
  renderStudyPage();
  await userEvent.click(screen.getByRole('button', { name: 'Start lesson' }));
  const start = await screen.findByRole('button', { name: 'Start quiz' });
  await waitFor(() => expect(start).toBeEnabled());
  await userEvent.click(start);
}

it('keeps rotating review actions in the session header before and after reveal', async () => {
  startStudySessionMock.mockResolvedValue({
    overview: { ...overview, dueCount: 1, reviewCount: 1, newCount: 0 },
    cards: [dueCard],
  });
  vi.mocked(beginClozePilot).mockResolvedValue(response('review', 'started'));
  renderStudyPage();
  await userEvent.click(screen.getByRole('button', { name: 'Start review' }));
  const menu = await screen.findByRole('button', { name: 'More card options' });
  const header = within(screen.getByTestId('study-review-header'));
  expect(header.getByRole('button', { name: 'More card options' })).toBe(menu);
  expect(header.queryByRole('button', { name: 'Edit card' })).not.toBeInTheDocument();
  await userEvent.click(menu);
  expect(header.getByRole('button', { name: 'Problem with this example' })).toBeEnabled();
  await userEvent.keyboard('{Escape}');
  expect(menu).toHaveFocus();
  await userEvent.click(screen.getByRole('button', { name: 'Reveal answer' }));
  expect(await header.findByRole('button', { name: 'Edit card' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'More card options' })).toBe(menu);
});

it('re-quizzes the last rotating card until it passes, grading the initial attempt only once', async () => {
  await startQuiz();
  await rate('Again');
  await rate('Again');
  await rate('Good');
  expect(await screen.findByText('Lesson complete', {}, { timeout: 3000 })).toBeVisible();
  const { calls } = vi.mocked(beginClozeActivity).mock;
  expect(calls).toHaveLength(2);
  const [first, second] = calls.map(([, id]) => id);
  expect(first).not.toBe(second);
  calls.forEach(([, , activity]) => {
    expect(activity).toEqual({ kind: 'practice', cardId: card.id, contextId: 'example' });
  });
  expect(vi.mocked(actOnClozePilot).mock.calls).toEqual([
    ['target', 'initial', 'again'],
    ['target', first, 'reveal'],
    ['target', first, 'again'],
    ['target', second, 'reveal'],
    ['target', second, 'good'],
  ]);
  expect(mutateAsyncMock).not.toHaveBeenCalled();
});

it('retries an interrupted practice request without resubmitting the failed grade', async () => {
  vi.mocked(beginClozeActivity).mockRejectedValueOnce(new Error('Connection lost'));
  await startQuiz();
  await rate('Again');
  const retry = await screen.findByRole(
    'button',
    { name: 'Retry the same action' },
    { timeout: 3000 }
  );
  await userEvent.click(retry);
  expect(await screen.findByRole('button', { name: 'Reveal answer' })).toBeEnabled();
  const { calls } = vi.mocked(beginClozeActivity).mock;
  expect(calls).toHaveLength(2);
  expect(calls[0]).toEqual(calls[1]);
  expect(actOnClozePilot).toHaveBeenCalledOnce();
});

it('opens a fresh practice attempt when undo restores a previously displayed retry', async () => {
  const lessonRetry = { priorAttemptId: 'previous', contextId: 'example' };
  const open = () => renderHook(() => useClozePilot('target', { cardId: card.id, lessonRetry }));
  const { result, unmount } = open();
  await waitFor(() => expect(result.current.view?.attempt).toBeTruthy());
  unmount();
  const { result: restored } = open();
  await waitFor(() => expect(restored.current.view?.attempt).toBeTruthy());
  const [original, reopened] = vi.mocked(beginClozeActivity).mock.calls;
  expect(reopened[1]).not.toBe(original[1]);
  expect(reopened[2]).toEqual(original[2]);
});
