import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { beginClozeActivity } from '../../../lib/clozeActivityApi';
import {
  changeClozeContext,
  getClozeContexts,
  type ClozeContext,
} from '../../../lib/clozeContextApi';
import { useStudyGradeConfirmation } from '../../../hooks/useStudyGradeConfirmation';
import ClozePilotReview from '../ClozePilotReview';
import { StudyReplayHost, StudyReplayMount } from '../studyReplayContext';
import StudyRotatingLessonPreview from '../StudyRotatingLessonPreview';
import { recordClozePlayback } from '../../../lib/clozePlaybackApi';
import { pendingClozePlaybacks } from '../../../lib/clozePlaybackStorage';
import {
  actOnClozePilot,
  beginClozePilot,
  type ClozePilotResponse,
} from '../../../lib/clozePilotApi';
import { baseCard, mockStudyCardMedia } from './studyCardPreviewFixtures';

vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));

vi.mock('../../../lib/clozePlaybackApi', async (original) => ({
  ...(await original<typeof import('../../../lib/clozePlaybackApi')>()),
  recordClozePlayback: vi.fn(),
}));

vi.mock('../../../lib/clozeActivityApi', () => ({ beginClozeActivity: vi.fn() }));

vi.mock('../../../lib/clozePilotApi', () => ({
  beginClozePilot: vi.fn(),
  actOnClozePilot: vi.fn(),
}));

vi.mock('../../../lib/clozeContextApi', () => ({
  getClozeContexts: vi.fn(),
  changeClozeContext: vi.fn(),
}));

const example: ClozeContext = {
  id: 'context-1',
  targetId: 'target-1',
  editorVersion: 1,
  revision: 1,
  disabledAt: null,
  removedAt: null,
  draft: null,
  published: {
    sentence: '試合を延期しました。',
    blank_start: 3,
    blank_length: 6,
    reading: '試合[しあい]を 延期[えんき]しました。',
    translation: 'postpone',
    audio_asset_id: 'sentence-audio',
    audio_text: '試合を延期しました。',
  },
};

const response = (status: 'started' | 'revealed' = 'started'): ClozePilotResponse => ({
  target: { id: 'target-1', sense: 'postpone', timeZone: 'America/New_York', cards: [] },
  attempt: {
    id: 'attempt-1',
    contextId: 'context-1',
    status,
    card: {
      ...baseCard,
      cardType: 'cloze',
      prompt: { clozeText: '試合を{{c1::延期しました}}。' },
      answer: {
        restoredText: '試合を延期しました。',
        restoredTextReading: '試合[しあい]を 延期[えんき]しました。',
        meaning: 'postpone',
      },
    },
  },
});

function audioResponse() {
  const revealed = response('revealed');
  revealed.attempt!.card.answer.answerAudio = {
    mediaKind: 'audio',
    source: 'generated',
    filename: 'rain.mp3',
    url: '/api/media/rain.mp3',
  };
  return revealed;
}

async function openExample() {
  vi.mocked(getClozeContexts).mockResolvedValue({
    target: { id: 'target-1', label: '延期する', sense: 'postpone' },
    contexts: [example],
  });
  const menu = await screen.findByRole('button', { name: 'More card options' });
  expect(screen.getByRole('button', { name: 'Edit card' })).toBeEnabled();
  await userEvent.click(menu);
  expect(screen.queryByRole('button', { name: 'Regenerate audio' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Practice only/i)).not.toBeInTheDocument();
  await userEvent.click(screen.getByText('Edit card'));
  await screen.findByDisplayValue('試合を[延期しました]。');
  expect(changeClozeContext).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Reveal answer' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
  expect(fireEvent.keyDown(document.body, { code: 'Space' })).toBe(true);
  expect(fireEvent.keyDown(document.body, { key: '3' })).toBe(true);
  expect(actOnClozePilot).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  mockStudyCardMedia();
  vi.mocked(recordClozePlayback).mockImplementation(async (event) => ({
    activityId: event.id,
    attemptId: event.attemptId,
    status: 'recorded',
    invalidatedReviewIds: [],
  }));
  vi.mocked(beginClozePilot).mockResolvedValue(response());
  vi.mocked(actOnClozePilot).mockResolvedValue(response('revealed'));
});

describe('Rotating cloze review', () => {
  it('teaches the frozen context, then hides that same answer for the initial quiz', async () => {
    const teaching = response();
    teaching.attempt!.initialLearning = true;
    const taught = response('revealed');
    taught.attempt!.initialLearning = true;
    vi.mocked(beginClozePilot).mockResolvedValue(teaching);
    vi.mocked(actOnClozePilot).mockResolvedValue(taught);
    const card = { ...baseCard, clozeTargetId: 'target-1' };
    const scope = { pileId: 'quartet' };
    const view = render(
      <StudyRotatingLessonPreview card={card} scope={scope}>
        {(ready) => (
          <button type="button" disabled={!ready}>
            Start quiz
          </button>
        )}
      </StudyRotatingLessonPreview>
    );
    expect(screen.getByRole('button', { name: 'Start quiz' })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start quiz' })).toBeEnabled());
    expect(beginClozePilot).toHaveBeenCalledWith('target-1', card.id, {
      scope: { pileId: 'quartet', cohortId: undefined },
    });
    expect(actOnClozePilot).toHaveBeenCalledWith('target-1', 'attempt-1', 'reveal');
    expect(screen.getByText('postpone')).toBeInTheDocument();
    expect(beginClozeActivity).not.toHaveBeenCalled();
    vi.mocked(beginClozePilot).mockResolvedValue(taught);
    view.rerender(
      <ClozePilotReview
        targetId="target-1"
        cardId={card.id}
        lessonPhase="quiz"
        lessonScope={scope}
      />
    );
    await screen.findByRole('button', { name: /Reveal answer/i });
    expect(screen.queryByText('postpone')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: '3' });
    expect(actOnClozePilot).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: /Reveal answer/i }));
    expect(screen.getByText('postpone')).toBeInTheDocument();
    expect(actOnClozePilot).toHaveBeenCalledTimes(1);
  });

  it.each(['click', 'shortcut'])(
    'shows the selected first-quiz rating immediately on %s',
    async (input) => {
      const taught = response('revealed');
      taught.attempt!.initialLearning = true;
      vi.mocked(beginClozePilot).mockResolvedValue(taught);
      const complete = vi.fn();
      const QuizSession = () => {
        const gradeConfirmation = useStudyGradeConfirmation(true, 'card-1');
        return (
          <>
            <button type="button" disabled={Boolean(gradeConfirmation.selectedGrade)}>
              End session
            </button>
            <ClozePilotReview
              targetId="target-1"
              lessonPhase="quiz"
              gradeConfirmation={gradeConfirmation}
              onComplete={complete}
            />
          </>
        );
      };
      render(<QuizSession />);
      await userEvent.click(await screen.findByRole('button', { name: 'Reveal answer' }));
      const good = screen.getByRole('button', { name: 'Good' });
      if (input === 'click') fireEvent.click(good);
      else fireEvent.keyDown(document.body, { key: '3' });
      expect(good).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: 'Again' })).toBeDisabled();
      fireEvent.keyDown(document.body, { key: '1' });
      await waitFor(() => expect(actOnClozePilot).toHaveBeenCalledOnce());
      expect(complete).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'End session' })).toBeDisabled();
      expect(good).toHaveAttribute('aria-pressed', 'true');
      await waitFor(() => expect(complete).toHaveBeenCalledOnce());
      expect(screen.getByRole('button', { name: 'End session' })).toBeEnabled();
    }
  );

  it('reveals a rotating listening card with Space while its prompt player has focus', async () => {
    const started = response();
    const revealed = audioResponse();
    const card = { ...baseCard, prompt: { cueAudio: revealed.attempt!.card.answer.answerAudio } };
    started.attempt!.card = card;
    revealed.attempt!.card = card;
    vi.mocked(beginClozePilot).mockResolvedValue(started);
    vi.mocked(actOnClozePilot).mockResolvedValue(revealed);
    render(<ClozePilotReview targetId="target-1" />);

    const prompt = await screen.findByRole('button', { name: 'Replay prompt audio' });
    prompt.focus();
    await userEvent.keyboard('[Space]');
    expect(await screen.findByRole('button', { name: 'Good' })).toBeEnabled();
    expect(actOnClozePilot).toHaveBeenCalledExactlyOnceWith('target-1', 'attempt-1', 'reveal');
    expect(recordClozePlayback).not.toHaveBeenCalled();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });

  it('plays the frozen sentence on quiz reveal and offers replay in the toolbar', async () => {
    const taught = audioResponse();
    taught.attempt!.initialLearning = true;
    vi.mocked(beginClozePilot).mockResolvedValue(taught);
    const toolbar = document.createElement('div');
    render(
      <StudyReplayMount.Provider value={vi.fn()}>
        <StudyReplayHost.Provider value={toolbar}>
          <ClozePilotReview targetId="target-1" lessonPhase="quiz" />
        </StudyReplayHost.Provider>
      </StudyReplayMount.Provider>
    );
    const reveal = await screen.findByRole('button', { name: 'Reveal answer' });
    expect(reveal).toHaveClass('study-session-reveal');
    expect(within(toolbar).queryByRole('button')).toBeNull();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    await userEvent.click(reveal);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    const replay = within(toolbar).getByRole('button', { name: 'Play answer audio' });
    expect(replay).toHaveAccessibleName('Play answer audio');
    expect(replay).toHaveTextContent(/^$/);
    fireEvent.click(replay);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  });

  it('keeps lesson navigation blocked until a failed reveal is retried', async () => {
    const teaching = response();
    teaching.attempt!.initialLearning = true;
    const taught = response('revealed');
    taught.attempt!.initialLearning = true;
    vi.mocked(beginClozePilot).mockResolvedValue(teaching);
    vi.mocked(actOnClozePilot)
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValue(taught);
    render(
      <StudyRotatingLessonPreview card={{ ...baseCard, clozeTargetId: 'target-1' }}>
        {(ready) => (
          <button type="button" disabled={!ready}>
            Start quiz
          </button>
        )}
      </StudyRotatingLessonPreview>
    );
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Start quiz' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Retry lesson' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start quiz' })).toBeEnabled());
    expect(vi.mocked(actOnClozePilot).mock.calls).toEqual([
      ['target-1', 'attempt-1', 'reveal'],
      ['target-1', 'attempt-1', 'reveal'],
    ]);
  });

  it('keeps replay and grading on the original attempt after cancelling an edit', async () => {
    vi.mocked(beginClozePilot).mockResolvedValue(audioResponse());
    render(<ClozePilotReview targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reveal answer' }));
    await openExample();
    await userEvent.click(screen.getByRole('button', { name: 'Play sentence' }));
    await waitFor(() =>
      expect(recordClozePlayback).toHaveBeenCalledWith(
        expect.objectContaining({ targetId: 'target-1', attemptId: 'attempt-1', surface: 'answer' })
      )
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/Practice only/i)).not.toBeInTheDocument();
    expect(changeClozeContext).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Good' }));
    await waitFor(() =>
      expect(actOnClozePilot).toHaveBeenCalledExactlyOnceWith('target-1', 'attempt-1', 'good')
    );
    expect(beginClozePilot).toHaveBeenCalledOnce();
  });

  it('resumes the same revealed answer after save without autoplaying twice', async () => {
    vi.mocked(beginClozePilot).mockResolvedValue(audioResponse());
    render(
      <StudyReplayMount.Provider value={vi.fn()}>
        <ClozePilotReview targetId="target-1" />
      </StudyReplayMount.Provider>
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Reveal answer' }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
    await openExample();
    vi.mocked(changeClozeContext)
      .mockResolvedValueOnce({
        context: { ...example, editorVersion: 2, draft: example.published },
      })
      .mockResolvedValueOnce({ context: { ...example, editorVersion: 3, revision: 2 } });
    fireEvent.change(screen.getByLabelText(/Full English meaning/i), {
      target: { value: 'postponed' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    expect(await screen.findByText(/Saved for future reviews/i)).toBeVisible();
    expect(vi.mocked(changeClozeContext).mock.calls.map(([, , body]) => body.action)).toEqual([
      'save',
      'publish',
    ]);
    expect(screen.queryByText(/Practice only/i)).not.toBeInTheDocument();
    expect(screen.getByText('postpone')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
    await userEvent.keyboard('[Space]');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(document.body, { code: 'Numpad3', key: 'PageDown' });
    await waitFor(() => expect(actOnClozePilot).toHaveBeenCalledOnce());
    expect(actOnClozePilot).toHaveBeenCalledWith('target-1', 'attempt-1', 'good');
    expect(beginClozePilot).toHaveBeenCalledOnce();
  });

  it.each([
    ['1', 'Digit1', 'again'],
    ['２', 'Digit2', 'hard'],
    ['PageDown', 'Numpad3', 'good'],
    ['4', '', 'easy'],
  ])(
    'replays the frozen audio and grades with %s from the focused player',
    async (key, code, grade) => {
      vi.mocked(actOnClozePilot).mockResolvedValueOnce(audioResponse());
      render(<ClozePilotReview targetId="target-1" />);
      await userEvent.click(await screen.findByRole('button', { name: 'Reveal answer' }));
      const replay = await screen.findByRole('button', { name: 'Play answer audio' });
      await userEvent.keyboard('[Space]');
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
      await waitFor(() =>
        expect(recordClozePlayback).toHaveBeenCalledWith(
          expect.objectContaining({
            targetId: 'target-1',
            attemptId: 'attempt-1',
            surface: 'answer',
          })
        )
      );
      replay.focus();
      await userEvent.keyboard('[Space]');
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
      fireEvent.keyDown(replay, { key, code });
      await waitFor(() =>
        expect(vi.mocked(actOnClozePilot).mock.calls).toEqual([
          ['target-1', 'attempt-1', 'reveal'],
          ['target-1', 'attempt-1', grade],
        ])
      );
    }
  );

  it('hides the missing word and reports the context from the overflow before reveal', async () => {
    render(<ClozePilotReview targetId="target-1" />);
    await screen.findByRole('button', { name: 'More card options' });
    expect(screen.queryByText('延期しました。')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'More card options' }));
    expect(screen.queryByRole('button', { name: 'Edit card' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Problem with this example' }));
    expect(actOnClozePilot).toHaveBeenCalledWith('target-1', 'attempt-1', 'report');
    expect(actOnClozePilot).toHaveBeenCalledOnce();
  });

  it('starts a resumed review on the prompt and grades the original attempt after a local reveal', async () => {
    vi.mocked(beginClozePilot).mockResolvedValue(response('revealed'));
    render(<ClozePilotReview targetId="target-1" />);
    const reveal = await screen.findByRole('button', { name: /Reveal answer/i });
    expect(screen.queryByText('postpone')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '3' });
    await userEvent.click(reveal);
    expect(actOnClozePilot).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Good' }));
    expect(actOnClozePilot).toHaveBeenCalledWith('target-1', 'attempt-1', 'good');
  });

  it('persists audio before playback and waits for its retry before grading', async () => {
    const revealed = response('revealed');
    revealed.attempt!.card.answer.answerAudio = {
      url: '/api/media/test.mp3',
      filename: 'test.mp3',
      mediaKind: 'audio',
      source: 'imported',
    };
    vi.mocked(beginClozePilot).mockResolvedValue(revealed);
    vi.mocked(recordClozePlayback).mockRejectedValue(new Error('Audio upload unavailable'));
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(async () => {
      expect(pendingClozePlaybacks('1')).toHaveLength(1);
    });
    render(<ClozePilotReview targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: /Reveal answer/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Play answer audio' }));
    await waitFor(() => expect(recordClozePlayback).toHaveBeenCalledOnce());
    fireEvent.keyDown(document.body, { key: '3' });
    await screen.findByRole('button', { name: 'Retry the same action' });
    expect(actOnClozePilot).not.toHaveBeenCalled();
    const [receipt] = pendingClozePlaybacks('1');
    vi.mocked(recordClozePlayback).mockResolvedValue({
      activityId: receipt.id,
      attemptId: receipt.attemptId,
      status: 'recorded',
      invalidatedReviewIds: [],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Retry the same action' }));
    await waitFor(() =>
      expect(actOnClozePilot).toHaveBeenCalledWith('target-1', 'attempt-1', 'good')
    );
    expect(pendingClozePlaybacks('1')).toEqual([]);
    expect(new Set(vi.mocked(recordClozePlayback).mock.calls.map(([event]) => event.id)).size).toBe(
      1
    );
  });

  it('reveals and grades with the keyboard, preserving the selected attempt', async () => {
    render(<ClozePilotReview targetId="target-1" />);
    await screen.findByRole('button', { name: 'More card options' });
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    await screen.findByRole('button', { name: 'Good' });
    fireEvent.keyDown(document.body, { key: '3' });
    await waitFor(() =>
      expect(actOnClozePilot).toHaveBeenLastCalledWith('target-1', 'attempt-1', 'good')
    );
  });

  it('retries the identical action after an ambiguous network failure', async () => {
    vi.mocked(actOnClozePilot)
      .mockRejectedValueOnce(new Error('Connection lost'))
      .mockResolvedValue(response('revealed'));
    render(<ClozePilotReview targetId="target-1" />);
    await screen.findByRole('button', { name: 'More card options' });
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'More card options' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Retry the same action' }));
    await screen.findByRole('button', { name: 'Good' });
    expect(vi.mocked(actOnClozePilot).mock.calls).toEqual([
      ['target-1', 'attempt-1', 'reveal'],
      ['target-1', 'attempt-1', 'reveal'],
    ]);
  });

  it('does not submit twice while reveal is pending', async () => {
    let resolve: ((value: ClozePilotResponse) => void) | undefined;
    vi.mocked(actOnClozePilot).mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    render(<ClozePilotReview targetId="target-1" />);
    await screen.findByRole('button', { name: 'More card options' });
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    await waitFor(() => expect(actOnClozePilot).toHaveBeenCalledOnce());
    resolve?.(response('revealed'));
    await screen.findByRole('button', { name: 'Good' });
  });

  it('explains a primed practice result while advancing without another grade', async () => {
    vi.mocked(actOnClozePilot)
      .mockResolvedValueOnce(response('revealed'))
      .mockResolvedValueOnce({
        ...response(),
        attempt: { ...response().attempt!, status: 'practice', primed: true },
      });
    render(<ClozePilotReview targetId="target-1" />);
    await screen.findByRole('button', { name: 'More card options' });
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    await screen.findByRole('button', { name: 'Good' });
    fireEvent.keyDown(document.body, { key: '3' });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Your review schedule did not change.'
    );
    expect(actOnClozePilot).toHaveBeenCalledTimes(2);
  });

  it('starts labelled practice and retries the same activity identity', async () => {
    const waiting = { ...response(), attempt: null };
    waiting.target.cards = [{ id: 'card-1', kind: 'production', dueAt: null, availableAt: null }];
    vi.mocked(beginClozePilot).mockResolvedValue(waiting);
    vi.mocked(beginClozeActivity)
      .mockRejectedValueOnce(new Error('Connection lost'))
      .mockResolvedValue({ ...response(), attempt: { ...response().attempt!, practice: true } });
    render(<ClozePilotReview targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Practise anyway' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Retry the same action' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Practice only');
    const { calls } = vi.mocked(beginClozeActivity).mock;
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual(calls[1]);
    expect(calls[0][2]).toEqual({ kind: 'practice', cardId: 'card-1' });
    expect(actOnClozePilot).not.toHaveBeenCalled();
  });

  it('pins the queued card and retries completion without another attempt', async () => {
    const onComplete = vi
      .fn()
      .mockRejectedValueOnce(new Error('Refresh failed'))
      .mockResolvedValue(undefined);
    const graded = {
      ...response(),
      attempt: { ...response().attempt!, status: 'graded' as const },
    };
    vi.mocked(actOnClozePilot)
      .mockResolvedValueOnce(response('revealed'))
      .mockResolvedValue(graded);
    render(<ClozePilotReview targetId="target-1" cardId="card-1" onComplete={onComplete} />);
    await screen.findByRole('button', { name: 'More card options' });
    expect(beginClozePilot).toHaveBeenCalledWith('target-1', 'card-1');
    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });
    await screen.findByRole('button', { name: 'Good' });
    fireEvent.keyDown(document.body, { key: '3' });
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Retry the same action' }));
    expect(screen.getByRole('button', { name: 'Good' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(2));
    expect(onComplete).toHaveBeenLastCalledWith(graded, 'good', expect.any(Number));
    expect(onComplete.mock.calls[1][2]).toBe(onComplete.mock.calls[0][2]);
    expect(beginClozePilot).toHaveBeenCalledOnce();
    expect(vi.mocked(actOnClozePilot).mock.calls.slice(1)).toEqual([
      ['target-1', 'attempt-1', 'good'],
      ['target-1', 'attempt-1', 'good'],
    ]);
  });

  it('uses an explicit practice attempt for a wrap-up practice card', async () => {
    vi.mocked(beginClozeActivity).mockResolvedValue({
      ...response(),
      attempt: { ...response().attempt!, practice: true },
    });
    render(<ClozePilotReview targetId="target-1" cardId="card-1" practiceMode />);
    expect(await screen.findByRole('status')).toHaveTextContent('Practice only');
    expect(beginClozePilot).not.toHaveBeenCalled();
    expect(beginClozeActivity).toHaveBeenCalledWith('target-1', expect.any(String), {
      kind: 'practice',
      cardId: 'card-1',
    });
  });

  it('shows delayed cards without treating them as completed', async () => {
    const waiting = response();
    waiting.attempt = null;
    waiting.target.cards = [
      { id: 'card-1', kind: 'recognition', dueAt: null, availableAt: '2026-12-07T15:00:00Z' },
    ];
    vi.mocked(beginClozePilot).mockResolvedValue(waiting);
    render(<ClozePilotReview targetId="target-1" />);
    await screen.findByText('No card is ready in this target.');
    expect(screen.getByText(/Original due dates are preserved/)).toBeInTheDocument();
    expect(actOnClozePilot).not.toHaveBeenCalled();
  });
});
