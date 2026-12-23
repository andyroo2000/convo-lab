import { getSelectableTtsVoices } from '@languageflow/shared/src/voiceSelection';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClozeAuthoringActivity from '../../../lib/clozeAuthoringActivity';
import {
  changeClozeContext,
  getClozeContexts,
  type ClozeContext,
} from '../../../lib/clozeContextApi';
import { getClozeGeneration, startClozeGeneration } from '../../../lib/clozeGenerationApi';
import { readClozeGeneration } from '../../../lib/clozeGenerationStorage';
import LinkedClozeContextEditor from '../LinkedClozeContextEditor';
import StudyAudioExposureContext from '../studyAudioExposureContext';
import { StudyReplayMount } from '../studyReplayContext';
import { mockStudyCardMedia } from './studyCardPreviewFixtures';

vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock('../../../hooks/useWarmAudioCache', () => ({ default: vi.fn() }));
vi.mock('../../common/VoicePreview', () => ({ default: () => null }));
vi.mock('../../../lib/clozeContextApi', () => ({
  changeClozeContext: vi.fn(),
  getClozeContexts: vi.fn(),
}));
vi.mock('../../../lib/clozeGenerationApi', async (original) => ({
  ...(await original<typeof import('../../../lib/clozeGenerationApi')>()),
  startClozeGeneration: vi.fn(),
  getClozeGeneration: vi.fn(),
}));

const [oldVoice, newVoice] = getSelectableTtsVoices('ja');
const sentence = '試合を延期しました。';
const published = {
  sentence,
  blank_start: 3,
  blank_length: 6,
  reading: '試合[しあい]を 延期[えんき]しました。',
  translation: 'We postponed the game.',
  voice_id: oldVoice.id,
  audio_asset_id: 'old-audio',
  audio_text: sentence,
};
const example: ClozeContext = {
  id: 'example',
  targetId: 'target',
  editorVersion: 7,
  revision: 1,
  published,
  draft: null,
  disabledAt: null,
  removedAt: null,
};
const generated = {
  ...example,
  editorVersion: 9,
  draft: { ...published, voice_id: newVoice.id, audio_asset_id: 'new-audio' },
};

beforeEach(() => {
  vi.resetAllMocks();
  mockStudyCardMedia();
  vi.spyOn(ClozeAuthoringActivity, 'send').mockResolvedValue(undefined);
  vi.mocked(getClozeContexts).mockResolvedValue({
    target: { id: 'target', label: '延期する', sense: 'postpone' },
    contexts: [example],
  });
  vi.mocked(changeClozeContext).mockImplementation(async (_target, _id, change) => {
    if (change.action === 'save' && change.content) {
      return { context: { ...example, editorVersion: 8, draft: change.content } };
    }
    if (change.action === 'publish') {
      return {
        context: { ...example, editorVersion: 10, revision: 2, published: generated.draft },
      };
    }
    return { context: example };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

function mockGeneration(status: 'ready' | 'failed' | 'stale', context: ClozeContext = generated) {
  vi.mocked(startClozeGeneration).mockImplementation(async (_target, contextId, request) => {
    const generation = { ...request, contextId, status, error: null };
    vi.mocked(getClozeGeneration).mockResolvedValue({ generation, context });
    return { generation };
  });
}

async function changeVoice(reviewPlayback = vi.fn()) {
  const onSaved = vi.fn();
  render(
    <StudyReplayMount.Provider value={vi.fn()}>
      <StudyAudioExposureContext.Provider value={reviewPlayback}>
        <LinkedClozeContextEditor targetId="target" contextId="example" onSaved={onSaved} />
      </StudyAudioExposureContext.Provider>
    </StudyReplayMount.Provider>
  );
  await userEvent.click(await screen.findByRole('combobox', { name: /Answer audio voice/ }));
  await userEvent.click(screen.getAllByRole('option')[1]);
  return onSaved;
}

const saveButton = () => screen.getByRole('button', { name: 'Save card' });
const generate = () =>
  userEvent.click(screen.getByRole('button', { name: 'Generate sentence audio' }));
const actions = () => vi.mocked(changeClozeContext).mock.calls.map(([, , change]) => change.action);

describe('Linked rotating example audio', () => {
  it('keeps voice variation enabled through generation, review playback and save', async () => {
    const rotating = { ...generated.draft, voice_id: null };
    mockGeneration('ready', { ...generated, draft: rotating });
    const playback = vi.fn();
    render(
      <StudyAudioExposureContext.Provider value={playback}>
        <LinkedClozeContextEditor targetId="target" contextId="example" mode="review" />
      </StudyAudioExposureContext.Provider>
    );
    const variation = () => screen.getByRole('checkbox', { name: 'Vary the voice on each review' });
    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Vary the voice on each review' })
    );
    expect(variation()).toBeChecked();
    expect(screen.queryByRole('combobox', { name: /Answer audio voice/ })).not.toBeInTheDocument();
    expect(startClozeGeneration).not.toHaveBeenCalled();
    await generate();
    await userEvent.click(await screen.findByRole('button', { name: 'Play sentence' }));
    expect(changeClozeContext).toHaveBeenCalledExactlyOnceWith('target', 'example', {
      action: 'save',
      expectedVersion: 7,
      content: expect.objectContaining({ voice_id: null, audio_asset_id: null }),
    });
    expect(playback).toHaveBeenCalledExactlyOnceWith('answer');
    expect(ClozeAuthoringActivity.send).not.toHaveBeenCalled();
    expect(variation()).toBeChecked();
    vi.mocked(changeClozeContext).mockResolvedValueOnce({
      context: { ...example, editorVersion: 10, revision: 2, published: rotating },
    });
    await userEvent.click(saveButton());
    expect(await screen.findByText(/Saved for future reviews/i)).toBeVisible();
    expect(actions()).toEqual(['save', 'publish']);
    expect(variation()).toBeChecked();
    expect(screen.queryByRole('combobox', { name: /Answer audio voice/ })).not.toBeInTheDocument();
  });

  it('plays the new recording and publishes the generated draft with one Save card click', async () => {
    mockGeneration('ready');
    const reviewPlayback = vi.fn();
    const onSaved = await changeVoice(reviewPlayback);
    await generate();
    const play = await screen.findByRole('button', { name: 'Play sentence' });
    expect(changeClozeContext).toHaveBeenLastCalledWith('target', 'example', {
      action: 'save',
      expectedVersion: 7,
      content: expect.objectContaining({
        voice_id: newVoice.id,
        audio_asset_id: null,
        audio_text: null,
      }),
    });
    expect(startClozeGeneration).toHaveBeenCalledWith(
      'target',
      'example',
      expect.objectContaining({ kind: 'speech', expectedVersion: 8 })
    );
    expect(readClozeGeneration('target', 'example')).toBeNull();
    await userEvent.click(play);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
    expect(vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0]).toContainHTML(
      '<source src="/api/media-assets/new-audio/content" type="audio/mpeg">'
    );
    expect(reviewPlayback).not.toHaveBeenCalled();
    expect(ClozeAuthoringActivity.send).toHaveBeenCalledWith(
      expect.objectContaining({ targetId: 'target', kind: 'audio' })
    );
    expect(onSaved).not.toHaveBeenCalled();
    await userEvent.click(saveButton());
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(actions()).toEqual(['preview', 'save', 'publish']);
    expect(changeClozeContext).toHaveBeenLastCalledWith('target', 'example', {
      action: 'publish',
      expectedVersion: 9,
    });
  });

  it('lets an existing recording be heard and cancelled without generating or applying it again', async () => {
    const onClose = vi.fn();
    vi.mocked(getClozeContexts).mockResolvedValueOnce({
      target: { id: 'target', label: '延期する', sense: 'postpone' },
      contexts: [generated],
    });
    vi.mocked(changeClozeContext).mockResolvedValueOnce({ context: generated });
    render(<LinkedClozeContextEditor targetId="target" contextId="example" onClose={onClose} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play sentence' }));
    expect(vi.mocked(HTMLMediaElement.prototype.play).mock.contexts[0]).toContainHTML(
      '<source src="/api/media-assets/new-audio/content" type="audio/mpeg">'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(startClozeGeneration).not.toHaveBeenCalled();
    expect(actions()).toEqual(['preview']);
  });

  it('keeps the edit open when a newer version prevents saving', async () => {
    mockGeneration('ready');
    const onSaved = await changeVoice();
    await generate();
    await screen.findByRole('button', { name: 'Play sentence' });
    vi.mocked(changeClozeContext).mockRejectedValueOnce(new Error('This context changed.'));
    await userEvent.click(saveButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('This context changed.');
    expect(onSaved).not.toHaveBeenCalled();
    expect(actions()).toEqual(['preview', 'save', 'publish']);
  });

  it('requires one blank and drops stale audio only when the spoken sentence changes', async () => {
    render(<LinkedClozeContextEditor targetId="target" contextId="example" />);
    const input = await screen.findByLabelText('Japanese sentence');
    const change = (value: string) => fireEvent.change(input, { target: { value } });
    change('試合を[延期]し[ました]。');
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Generate sentence audio' })).toBeDisabled();
    change('明日の試合を[延期しました]。');
    expect(screen.queryByRole('button', { name: 'Play sentence' })).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    change('[試合]を延期しました。');
    expect(screen.getByRole('button', { name: 'Play sentence' })).toBeEnabled();
    expect(saveButton()).toBeEnabled();
    expect(actions()).toEqual(['preview']);
  });

  it('requires a replacement recording after a voice change', async () => {
    const onSaved = await changeVoice();
    expect(screen.queryByRole('button', { name: 'Play sentence' })).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    await userEvent.click(saveButton());
    expect(actions()).toEqual(['preview']);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it.each(['failed', 'stale'] as const)('does not publish a %s generation', async (status) => {
    mockGeneration(status);
    const onSaved = await changeVoice();
    await generate();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Dismiss generation request' })
    );
    expect(screen.queryByRole('button', { name: 'Play sentence' })).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    expect(actions()).toEqual(['preview', 'save']);
    expect(onSaved).not.toHaveBeenCalled();
  });
});
