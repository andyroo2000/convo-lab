import { fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from '../../../i18n';
import JlptMasteryCard from '../JlptMasteryCard';

const { overviewMock, refetchMock } = vi.hoisted(() => ({
  overviewMock: vi.fn(),
  refetchMock: vi.fn(),
}));

vi.mock('../../../hooks/useStudy', () => ({
  useStudyOverview: (...parameters: unknown[]) => overviewMock(...parameters),
}));

const mastery = {
  N5: {
    vocabulary: {
      masteryPercent: 76,
      known: 560,
      knownFromCards: 522,
      knownFromWaniKani: 110,
      knownFromBoth: 72,
      matched: 554,
      covered: 554,
      total: 684,
    },
    grammar: {
      masteryPercent: 99,
      known: 76,
      knownFromCards: 76,
      knownFromWaniKani: 0,
      knownFromBoth: 0,
      matched: 77,
      covered: 77,
      total: 77,
    },
  },
  N4: {
    vocabulary: {
      masteryPercent: 41,
      known: 262,
      knownFromCards: 198,
      knownFromWaniKani: 91,
      knownFromBoth: 27,
      matched: 230,
      covered: 230,
      total: 640,
    },
    grammar: {
      masteryPercent: 22,
      known: 20,
      knownFromCards: 20,
      knownFromWaniKani: 0,
      knownFromBoth: 0,
      matched: 31,
      covered: 31,
      total: 89,
    },
  },
};

const setOverview = (overrides = {}) =>
  overviewMock.mockReturnValue({
    data: { jlptMastery: mastery },
    isLoading: false,
    isError: false,
    refetch: refetchMock,
    ...overrides,
  });

const setVocabularyMatches = (counts: { tested?: number; contextOnly?: number }) =>
  setOverview({
    data: {
      jlptMastery: {
        N5: {
          vocabulary: { ...mastery.N5.vocabulary, ...counts },
          grammar: { ...mastery.N5.grammar, tested: 77, contextOnly: 0 },
        },
      },
    },
  });

describe('JlptMasteryCard', () => {
  beforeEach(() => {
    overviewMock.mockReset();
    refetchMock.mockReset();
    setOverview();
  });

  it('shows separate N5 and N4 vocabulary and grammar level bands', () => {
    render(<JlptMasteryCard />);

    expect(overviewMock).toHaveBeenCalledWith({ enabled: true, refetchOnMount: 'always' });
    expect(screen.getByRole('heading', { name: 'N5' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'N4' })).toBeInTheDocument();
    expect(screen.getByText('Foundation')).toBeInTheDocument();
    expect(screen.getByText('Next step')).toBeInTheDocument();

    expect(screen.getByRole('progressbar', { name: 'N5 Vocabulary mastery' })).toHaveAttribute(
      'aria-valuenow',
      '76'
    );
    expect(screen.getByRole('progressbar', { name: 'N5 Grammar mastery' })).toHaveAttribute(
      'aria-valuenow',
      '99'
    );
    expect(screen.getByRole('progressbar', { name: 'N4 Vocabulary mastery' })).toHaveAttribute(
      'aria-valuenow',
      '41'
    );
    expect(screen.getByRole('progressbar', { name: 'N4 Grammar mastery' })).toHaveAttribute(
      'aria-valuenow',
      '22'
    );
    expect(screen.getByText('560 of 684')).toBeInTheDocument();
    expect(screen.getByText('522')).toBeInTheDocument();
    expect(screen.getByText('110')).toBeInTheDocument();
    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getAllByText('From ConvoLab cards')).toHaveLength(2);
    expect(screen.getAllByText('From WaniKani')).toHaveLength(2);
    expect(screen.getAllByText('Counted in both')).toHaveLength(2);
    expect(screen.getByText('554 of 684')).toBeInTheDocument();
    expect(screen.getByText('76 of 77')).toBeInTheDocument();
    expect(screen.getByText('77 of 77')).toBeInTheDocument();
    expect(screen.getByText('262 of 640')).toBeInTheDocument();
    expect(screen.getByText('20 of 89')).toBeInTheDocument();
  });

  it('splits matched vocabulary without changing known or adding grammar rows', () => {
    setVocabularyMatches({ tested: 524, contextOnly: 30 });
    render(<JlptMasteryCard />);

    const [vocabulary, grammar] = screen.getAllByRole('article');
    expect(within(vocabulary).getByText('560 of 684')).toBeInTheDocument();
    expect(within(vocabulary).getByText('554 of 684')).toBeInTheDocument();
    expect(within(vocabulary).getByText('Directly tested')).toBeInTheDocument();
    expect(within(vocabulary).getByText('524')).toBeInTheDocument();
    expect(within(vocabulary).getByText('In sentences only')).toBeInTheDocument();
    expect(within(vocabulary).getByText('30')).toBeInTheDocument();
    expect(within(grammar).queryByText('Directly tested')).not.toBeInTheDocument();
    expect(within(grammar).queryByText('In sentences only')).not.toBeInTheDocument();
    expect(
      screen.getByText(/a Guru\+ card tests it or you’ve passed it on WaniKani/)
    ).toBeInTheDocument();
  });

  it('shows zero sentence-only matches in Japanese', () => {
    setVocabularyMatches({ tested: 554, contextOnly: 0 });
    render(
      <I18nextProvider i18n={i18n.cloneInstance({ lng: 'ja' })}>
        <JlptMasteryCard />
      </I18nextProvider>
    );

    const vocabulary = within(screen.getAllByRole('article')[0]);
    expect(vocabulary.getByText('出題される単語')).toBeInTheDocument();
    expect(vocabulary.getByText('例文にのみ登場する単語')).toBeInTheDocument();
    expect(vocabulary.getByText('0')).toBeInTheDocument();
    expect(screen.getByText(/その単語を出題するカードが Guru 以上/)).toBeInTheDocument();
  });

  it.each([
    {},
    { tested: 524 },
    { tested: 524, contextOnly: 31 },
    { tested: 555, contextOnly: -1 },
  ])('keeps the original match total for missing or inconsistent counts %j', (counts) => {
    setVocabularyMatches(counts);
    render(<JlptMasteryCard />);

    expect(screen.getByText('554 of 684')).toBeInTheDocument();
    expect(screen.queryByText('Directly tested')).not.toBeInTheDocument();
    expect(screen.queryByText('In sentences only')).not.toBeInTheDocument();
    expect(screen.getByText(/Known combines Guru\+ ConvoLab cards/)).toBeInTheDocument();
  });

  it('renders all five levels in order with independent vocabulary and grammar totals', () => {
    const higherLevels = Object.fromEntries(
      [
        ['N3', 1730, 130],
        ['N2', 1812, 149],
        ['N1', 3423, 150],
      ].map(([level, vocabulary, grammar]) => [
        level,
        {
          vocabulary: {
            masteryPercent: 12,
            known: 10,
            matched: 20,
            covered: 20,
            total: vocabulary,
          },
          grammar: { masteryPercent: 7, known: 3, matched: 5, covered: 5, total: grammar },
        },
      ])
    );
    setOverview({ data: { jlptMastery: { ...mastery, ...higherLevels } } });
    render(<JlptMasteryCard />);

    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    ).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    expect(screen.getAllByRole('progressbar')).toHaveLength(10);
    ['N3', 'N2', 'N1'].forEach((level) => {
      expect(
        screen.getByRole('progressbar', { name: `${level} Vocabulary mastery` })
      ).toHaveAttribute('aria-valuenow', '12');
      expect(screen.getByRole('progressbar', { name: `${level} Grammar mastery` })).toHaveAttribute(
        'aria-valuenow',
        '7'
      );
    });
    expect(screen.getByText('10 of 3423')).toBeInTheDocument();
    expect(screen.getByText('3 of 150')).toBeInTheDocument();
  });

  it('clamps inconsistent legacy values and falls back to covered for matched', () => {
    setOverview({
      data: {
        jlptMastery: {
          N5: {
            ...mastery.N5,
            vocabulary: {
              masteryPercent: 140,
              known: 120,
              covered: 110,
              total: 100,
            },
          },
        },
      },
    });

    render(<JlptMasteryCard />);

    const progress = screen.getByRole('progressbar', { name: 'N5 Vocabulary mastery' });
    expect(progress).toHaveAttribute('aria-valuenow', '100');
    const vocabulary = screen.getAllByRole('article')[0];
    expect(within(vocabulary).getAllByText('100 of 100')).toHaveLength(2);
  });

  it('keeps rendering an N5-only response during the backend rollout', () => {
    setOverview({
      data: {
        jlptMastery: {
          N5: mastery.N5,
        },
      },
    });

    render(<JlptMasteryCard />);

    expect(screen.getByRole('heading', { name: 'N5' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'N4' })).not.toBeInTheDocument();
  });

  it('retries a failed overview request', () => {
    setOverview({ data: undefined, isError: true });
    render(<JlptMasteryCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetchMock).toHaveBeenCalledOnce();
  });

  it('announces loading and handles an unavailable mastery estimate', () => {
    setOverview({ data: undefined, isLoading: true });
    const view = render(<JlptMasteryCard />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading your mastery estimate');

    setOverview({ data: {} });
    view.rerender(<JlptMasteryCard />);
    expect(screen.getByText('A mastery estimate isn’t available yet.')).toBeInTheDocument();
  });
});
