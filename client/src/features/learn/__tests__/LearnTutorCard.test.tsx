import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LearnTutorCard from '../LearnTutorCard';
import LearnTranscript from '../LearnTranscript';
import useLearnTutor from '../useLearnTutor';
import { LearnQuestion } from '../LearnLessonContent';
import type { LearnLesson, LearnSession, LearnTurn } from '../types';

const tutors = [
  { id: 'hana', name: 'Hana', gender: 'F', avatar: 'hana', avatarUrl: '/hana.png' },
  { id: 'ren', name: 'Ren', gender: 'M', avatar: 'ren', avatarUrl: '/ren.png' },
];
const SelectedCard = () => {
  const tutor = useLearnTutor('local-user');
  return <LearnTutorCard tutor={tutor}>What do you think?</LearnTutorCard>;
};
const lesson: LearnLesson = {
  id: 'rashii',
  title: 'らしい',
  subtitle: '',
  source: '',
  reference: '',
  checkCount: 4,
  exerciseCount: 6,
};
const session: LearnSession = {
  id: 's',
  lessonId: 'rashii',
  version: 1,
  busy: false,
  updatedAt: '',
  state: { phase: 'check', index: 0, answered: false, turns: [] },
  prompt: {
    id: 'first',
    prompt: 'What does らしい tell you?',
    teaching: {
      title: 'Apparently',
      explanation: 'Pass on something you heard.',
      example: { japanese: '来ないらしい。', english: 'Apparently not coming.' },
    },
  },
};

describe('Learn tutor cards', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['ren', '/ren.png'],
    [null, '/hana.png'],
  ])('uses the Journal preference %s and the API default when unset', (selectedId, avatar) => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(['journal-tutor', 'local-user'], { data: { selectedId, tutors } });
    render(
      <QueryClientProvider client={client}>
        <SelectedCard />
      </QueryClientProvider>
    );
    expect(screen.getByRole('img', { name: 'Your tutor' })).toHaveAttribute('src', avatar);
  });

  it('places the question in its own tutor card outside the explanation', () => {
    render(<LearnQuestion session={session} lesson={lesson} />);
    const explanation = screen.getByRole('region', { name: 'Explanation' });
    expect(within(explanation).getByText('Pass on something you heard.')).toBeVisible();
    expect(within(explanation).queryByText('What does らしい tell you?')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Your tutor' })).toBeVisible();
    expect(screen.getByText('What does らしい tell you?')).toBeVisible();
  });

  it('shows the explanation first, then dots, then the actual check-in', () => {
    const question = (intro: 'reading' | 'typing' | 'settled') => (
      <LearnQuestion session={session} lesson={lesson} intro={intro} />
    );
    const { rerender } = render(question('reading'));
    expect(screen.getByText('Pass on something you heard.')).toBeVisible();
    expect(screen.queryByRole('img', { name: 'Your tutor' })).not.toBeInTheDocument();
    rerender(question('typing'));
    expect(screen.getByRole('img', { name: 'Your tutor' })).toBeInTheDocument();
    expect(screen.queryByText('What does らしい tell you?')).not.toBeInTheDocument();
    rerender(question('settled'));
    expect(screen.getByText('What does らしい tell you?')).toBeInTheDocument();
  });

  it('expands the same typing bubble into the new feedback without replaying the previous turn', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();

        disconnect = vi.fn();
      }
    );
    const earlier: LearnTurn = {
      id: 'past',
      stepKey: 'check:0',
      kind: 'clarify',
      text: 'One more example?',
      message: 'Here you go.',
      segments: [],
    };
    const reply = { ...earlier, id: 'new', text: 'Is that formal?', message: 'It is casual.' };
    const { rerender } = render(
      <LearnTranscript stepKey="check:0" turns={[earlier]} pending={reply.text} typing />
    );
    const exchange = screen.getAllByRole('article')[1];
    const tutor = within(exchange).getByRole('img', { name: 'Your tutor' });
    const outgoing = within(exchange).getByText(reply.text);
    expect(within(exchange).queryByText(reply.message)).not.toBeInTheDocument();
    expect(screen.getByText(earlier.message)).toBeVisible();
    rerender(<LearnTranscript stepKey="check:0" turns={[earlier, reply]} typing reveal />);
    expect(screen.getByText(reply.text)).toBe(outgoing);
    expect(within(exchange).getByRole('img', { name: 'Your tutor' })).toBe(tutor);
    expect(within(exchange).getByText(reply.message)).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
