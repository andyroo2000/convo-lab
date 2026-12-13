import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, vi } from 'vitest';
import { saveKeyboardMode } from '../../journal/journalKeyboardPreference';
import LearnLessonWorkspace from '../LearnLessonWorkspace';
import { getLearnSession, openLearnLesson, sendLearnTurn } from '../learnApi';
import type { LearnLesson, LearnSession } from '../types';

vi.mock('../useLearnTutor', () => ({ useLearnPortraits: () => ({ narrator: '/narrator.png' }) }));
vi.mock('../learnApi', () => ({
  getLearnSession: vi.fn(),
  openLearnLesson: vi.fn(),
  sendLearnTurn: vi.fn(),
}));

// These tests exercise the actual lesson controls and navigation without typing delays.
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  useReducedMotion: () => true,
}));

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  saveKeyboardMode('device');
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('scrollBy', vi.fn());
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();

      disconnect = vi.fn();
    }
  );
});

afterEach(() => vi.unstubAllGlobals());

const lesson: LearnLesson = {
  id: 'rashii',
  title: 'らしい',
  subtitle: 'Hearsay',
  source: 'Chapter 1',
  reference: 'Something you heard.',
  checkCount: 4,
  exerciseCount: 6,
};

export const saved: LearnSession = {
  id: 's',
  lessonId: lesson.id,
  version: 1,
  busy: false,
  updatedAt: '',
  state: { phase: 'check', index: 0, answered: false, turns: [] },
  prompt: { id: 'first', prompt: 'Does that make sense so far?' },
};

export const send = vi.mocked(sendLearnTurn);
export const refresh = vi.mocked(getLearnSession);
export const navigation = () =>
  within(screen.getByRole('navigation', { name: 'Lesson navigation' }));
export const reply = () => screen.getByRole('textbox', { name: 'Your reply' });
export function options() {
  fireEvent.click(screen.getByLabelText('Lesson options'));
  return navigation();
}

export async function openLesson(session = saved, overrides: Partial<LearnLesson> = {}) {
  vi.mocked(openLearnLesson).mockResolvedValue(session);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  render(
    <MemoryRouter initialEntries={['/app/learn/rashii']}>
      <QueryClientProvider client={client}>
        <main>
          <LearnLessonWorkspace ownerId="owner" lesson={{ ...lesson, ...overrides }} />
        </main>
      </QueryClientProvider>
    </MemoryRouter>
  );
  await screen.findByRole('navigation', { name: 'Lesson navigation' });
  return client;
}
