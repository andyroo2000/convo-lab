import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import JournalTeacher from '../JournalTeacher';
import JournalPreferences from '../JournalPreferences';
import { getTutorPreferences, prepareTutorQuestion, saveTutorPreference } from '../journalTutor';
import type { FeedbackLevel, JournalTutor, TutorQuestion } from '../journalTutor';
import type { JournalAnalysis } from '../types';

vi.mock('../journalTutor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../journalTutor')>()),
  getTutorPreferences: vi.fn(),
  saveTutorPreference: vi.fn(),
  prepareTutorQuestion: vi.fn(),
}));
const tutors: JournalTutor[] = [
  { id: 'hana', name: 'Hana', gender: 'F', avatar: 'hana-v1' },
  { id: 'ren', name: 'Ren', gender: 'M', avatar: 'ren-v1' },
];
const analysis: JournalAnalysis = {
  id: 'analysis',
  sourceVersion: 1,
  status: 'ready',
  error: null,
  updatedAt: 'now',
  replyRevision: 0,
  result: {
    title: 'Movie',
    correctedText: '映画を見た。',
    correctedReading: '映画[えいが]を見[み]た。',
    question: '誰と見ましたか。',
    questionReading: '誰[だれ]と見[み]ましたか。',
    questionTranslation: 'Who did you watch it with?',
    segments: [],
  },
};
const originalDialogs = {
  showModal: HTMLDialogElement.prototype.showModal,
  close: HTMLDialogElement.prototype.close,
};
let selected: string | null;
let feedbackLevel: FeedbackLevel | undefined;
let question: TutorQuestion;
beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  selected = null;
  feedbackLevel = undefined;
  question = {
    id: 'question',
    text: '誰と見ましたか。',
    reading: '誰[だれ]と見[み]ましたか。',
    translation: 'Who did you watch it with?',
    tutor: null,
  };
  vi.mocked(getTutorPreferences).mockImplementation(async () => ({
    data: { selectedId: selected, tutors, feedbackLevel },
  }));
  vi.mocked(saveTutorPreference).mockImplementation(async (change) => {
    if ('tutorId' in change) selected = change.tutorId;
    else feedbackLevel = change.feedbackLevel;
    return { data: { selectedId: selected, tutors, feedbackLevel } };
  });
  vi.mocked(prepareTutorQuestion).mockImplementation(async () => {
    if (!question.tutor)
      question = { ...question, tutor: tutors.find((t) => t.id === selected) ?? null };
    return { data: question };
  });
});
afterEach(() => Object.assign(HTMLDialogElement.prototype, originalDialogs));
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <JournalPreferences ownerId="a" appearance={null} />
      <JournalTeacher ownerId="a" entryId="entry" analysis={analysis} />
    </QueryClientProvider>
  );
}
it('asks for the first tutor, saves the choice, and shows their portrait with hidden English', async () => {
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Hana (F)' }));
  await screen.findByRole('img', { name: 'Hana, your tutor' });
  expect(saveTutorPreference).toHaveBeenCalledWith({ tutorId: 'hana' }, expect.anything());
  expect(screen.queryByRole('region', { name: 'Choose your tutor' })).not.toBeInTheDocument();
  const translation = screen.getByText('Who did you watch it with?');
  expect(translation).not.toBeVisible();
  expect(screen.getByText('だれ')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show English' }));
  const toggle = screen.getByRole('button', { name: 'Hide English' });
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(toggle).toHaveAttribute('aria-controls', translation.id);
  expect(toggle).toHaveClass('bg-indigo', 'text-white');
  expect(translation).toBeVisible();
  expect(translation).toHaveAttribute('lang', 'en');
  fireEvent.pointerDown(document.body);
  expect(translation).toBeVisible();
  fireEvent.click(toggle);
  expect(translation).not.toBeVisible();
  expect(screen.getByRole('button', { name: 'Show English' })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});
it('changes the account default while keeping the existing question with its original tutor', async () => {
  selected = 'hana';
  [question.tutor] = tutors;
  mount();
  await screen.findByRole('img', { name: 'Hana, your tutor' });
  fireEvent.click(screen.getByRole('button', { name: 'Tutor preferences' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Ren (M)' }));
  await waitFor(() => expect(selected).toBe('ren'));
  expect(screen.getByRole('dialog', { name: 'Tutor preferences' })).toBeVisible();
  expect(screen.getByRole('img', { name: 'Hana, your tutor' })).toBeInTheDocument();
  expect(question.tutor?.id).toBe('hana');
});
it('defaults missing feedback to Balanced and saves feedback without replacing the tutor or question', async () => {
  selected = 'hana';
  [question.tutor] = tutors;
  mount();
  await screen.findByRole('img', { name: 'Hana, your tutor' });
  const opener = screen.getByRole('button', { name: 'Tutor preferences' });
  fireEvent.click(opener);
  const balanced = await screen.findByRole('button', { name: /^Balanced/ });
  expect(balanced).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(balanced);
  expect(saveTutorPreference).not.toHaveBeenCalled();
  const thorough = screen.getByRole('button', { name: /^Thorough/ });
  fireEvent.click(thorough);
  await waitFor(() => expect(thorough).toHaveAttribute('aria-pressed', 'true'));
  expect(saveTutorPreference).toHaveBeenCalledWith(
    { feedbackLevel: 'thorough' },
    expect.anything()
  );
  expect(prepareTutorQuestion).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Close tutor preferences' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(opener).toHaveTextContent('Hana · Thorough');
});
it('keeps the current selection and prevents overlapping changes while saving', async () => {
  selected = 'hana';
  [question.tutor] = tutors;
  let finish!: () => void;
  vi.mocked(saveTutorPreference).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ data: { selectedId: selected, tutors, feedbackLevel: 'gentle' } });
      })
  );
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Tutor preferences' }));
  const gentle = await screen.findByRole('button', { name: /^Gentle/ });
  fireEvent.click(gentle);
  const ren = screen.getByRole('button', { name: 'Ren (M)' });
  await waitFor(() => expect(ren).toBeDisabled());
  expect(screen.getByRole('button', { name: /^Balanced/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: /^Thorough/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Close tutor preferences' })).toBeDisabled();
  fireEvent.click(ren);
  finish();
  await waitFor(() => expect(gentle).toHaveAttribute('aria-pressed', 'true'));
  expect(ren).toBeEnabled();
  expect(saveTutorPreference).toHaveBeenCalledTimes(1);
});
it('retains the saved level on failure and retries just the failed change', async () => {
  selected = 'ren';
  [question.tutor] = tutors;
  feedbackLevel = 'thorough';
  vi.mocked(saveTutorPreference).mockRejectedValueOnce(new Error('Offline'));
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Tutor preferences' }));
  const gentle = await screen.findByRole('button', { name: /^Gentle/ });
  fireEvent.click(gentle);
  await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: /^Thorough/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(gentle).toHaveAttribute('aria-pressed', 'true'));
  expect(saveTutorPreference).toHaveBeenLastCalledWith(
    { feedbackLevel: 'gentle' },
    expect.anything()
  );
  expect(selected).toBe('ren');
});
it('keeps the chooser available when the preference cannot be saved', async () => {
  vi.mocked(saveTutorPreference).mockRejectedValue(new Error('Offline'));
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Hana (F)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved');
  expect(screen.getByRole('button', { name: 'Hana (F)' })).toBeEnabled();
  expect(selected).toBeNull();
  vi.mocked(saveTutorPreference).mockResolvedValue({ data: { selectedId: 'hana', tutors } });
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(saveTutorPreference).toHaveBeenCalledTimes(2));
});
