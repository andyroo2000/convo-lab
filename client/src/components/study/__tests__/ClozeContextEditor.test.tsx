import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { beginClozeActivity } from '../../../lib/clozeActivityApi';
import ClozeContextEditor from '../ClozeContextEditor';
import LinkedClozeContextEditor from '../LinkedClozeContextEditor';
import {
  changeClozeContext,
  getClozeContexts,
  type ClozeContext,
} from '../../../lib/clozeContextApi';
import { changeClozeSentence, clozeParts, clozeSelection } from '../clozeContextSelection';

vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock('../../../lib/clozeActivityApi', () => ({ beginClozeActivity: vi.fn() }));

vi.mock('../../../lib/clozeContextApi', () => ({
  changeClozeContext: vi.fn(),
  getClozeContexts: vi.fn(),
}));
vi.mock('../ClozeContextCardPicker', () => ({
  default: ({ onCopy }: { onCopy: (card: StudyCardSummary, audio: boolean) => void }) => (
    <button
      type="button"
      onClick={() =>
        onCopy({ id: 'legacy-id', syncId: 'canonical-id', revision: 8 } as StudyCardSummary, true)
      }
    >
      Copy source fixture
    </button>
  ),
}));
vi.mock('../../common/VoiceSelect', () => ({ default: () => <div>Voice selector</div> }));
vi.mock('../StudyAudioPlayer', () => ({
  default: () => <button type="button">Sentence audio</button>,
}));
vi.mock('../StudyRubyText', () => ({
  default: ({ text }: { text: string }) => <span>{text}</span>,
}));

const original: ClozeContext = {
  id: 'context-1',
  targetId: 'target-1',
  editorVersion: 0,
  revision: 1,
  disabledAt: null,
  removedAt: null,
  draft: null,
  published: {
    sentence: '雨で試合を延期しました。',
    reading: '雨[あめ]で 試合[しあい]を 延期[えんき]しました。',
    translation: 'We postponed the game.',
    blank_start: 5,
    blank_length: 6,
    audio_asset_id: 'audio-1',
    audio_text: '雨で試合を延期しました。',
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getClozeContexts).mockResolvedValue({
    target: { id: 'target-1', label: '延期する', sense: 'postpone' },
    contexts: [original],
  });
  vi.mocked(changeClozeContext).mockImplementation(async (_target, id, payload) => ({
    context: {
      ...original,
      id,
      editorVersion:
        payload.action === 'preview' ? payload.expectedVersion : payload.expectedVersion + 1,
      draft: payload.content ?? original.published,
    },
  }));
});

describe('Context authoring', () => {
  it('opens the linked example and saves edits to its own revision', async () => {
    render(<LinkedClozeContextEditor targetId="target-1" contextId={original.id} />);
    const sentence = await screen.findByDisplayValue('雨で試合を[延期しました]。');
    expect(screen.queryByRole('button', { name: 'Publish draft' })).not.toBeInTheDocument();
    fireEvent.change(sentence, { target: { value: '雨で[試合]を延期しました。' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    expect(changeClozeContext).toHaveBeenCalledWith('target-1', original.id, {
      action: 'save',
      expectedVersion: original.editorVersion,
      content: { ...original.published, blank_start: 2, blank_length: 2 },
    });
    expect(changeClozeContext).toHaveBeenLastCalledWith('target-1', original.id, {
      action: 'publish',
      expectedVersion: 1,
    });
  });

  it('copies a source by canonical sync identity and its actual revision', async () => {
    render(<ClozeContextEditor targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Use an existing card' }));
    await userEvent.click(screen.getByRole('button', { name: 'Copy source fixture' }));
    expect(changeClozeContext).toHaveBeenLastCalledWith(
      'target-1',
      expect.any(String),
      expect.objectContaining({
        action: 'copy',
        sourceCardId: 'canonical-id',
        sourceRevision: 8,
      })
    );
  });

  it('records a target preview before showing the word and reuses its identity on retry', async () => {
    vi.mocked(beginClozeActivity).mockRejectedValueOnce(new Error('Exposure not saved'));
    render(<ClozeContextEditor targetId="target-1" />);
    await screen.findByRole('alert');
    expect(screen.queryByRole('heading', { name: /延期する/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload latest version' }));
    await screen.findByRole('heading', { name: /延期する/ });
    const { calls } = vi.mocked(beginClozeActivity).mock;
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual(calls[1]);
    expect(calls[0][2]).toEqual({ kind: 'preview' });
  });

  it('selects a repeated word by Unicode occurrence and clears stale audio on sentence edits', () => {
    const sentence = '𠮷野で雨、東京でも雨。';
    const start = sentence.lastIndexOf('雨');
    const selection = clozeSelection(sentence, start, start + 1);
    expect(selection).toEqual({ blank_start: 9, blank_length: 1 });
    expect(clozeParts({ sentence, ...selection })).toEqual({
      before: '𠮷野で雨、東京でも',
      answer: '雨',
      after: '。',
    });
    expect(
      changeClozeSentence({ sentence, ...selection, audio_asset_id: 'audio' }, '晴れです。')
    ).toMatchObject({ blank_start: null, audio_asset_id: null });
  });

  it('records explicit editor exposure before showing the selected example', async () => {
    render(<ClozeContextEditor targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Example 1' }));
    await waitFor(() =>
      expect(changeClozeContext).toHaveBeenCalledWith(
        'target-1',
        'context-1',
        expect.objectContaining({
          action: 'preview',
          expectedVersion: 0,
          previewId: expect.any(String),
        })
      )
    );
    expect(screen.getByLabelText('Japanese sentence')).toHaveValue(original.published?.sentence);
  });

  it('saves a new draft with the exact selected occurrence and preserves its identity', async () => {
    render(<ClozeContextEditor targetId="target-1" />);
    const sentence = await screen.findByLabelText('Japanese sentence');
    fireEvent.change(sentence, { target: { value: '雨が降っています。' } });
    (sentence as HTMLTextAreaElement).setSelectionRange(0, 1);
    await userEvent.click(screen.getByRole('button', { name: 'Use selection as blank' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    const call = vi.mocked(changeClozeContext).mock.calls[0];
    expect(call[2]).toMatchObject({
      action: 'save',
      expectedVersion: 0,
      content: { sentence: '雨が降っています。', blank_start: 0, blank_length: 1 },
    });
    expect(call[1]).toMatch(/^[0-9a-hjkmnp-tv-z]{26}$/);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Publish draft' })).toBeEnabled()
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publish draft' }));
    expect(changeClozeContext).toHaveBeenLastCalledWith('target-1', call[1], {
      action: 'publish',
      expectedVersion: 1,
    });
  });

  it('keeps unsaved content by disabling example switching until saved or discarded', async () => {
    render(<ClozeContextEditor targetId="target-1" />);
    fireEvent.change(await screen.findByLabelText('Japanese sentence'), {
      target: { value: '保存前の文。' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Example 1' }));
    expect(screen.getByLabelText('Japanese sentence')).toHaveValue('保存前の文。');
    expect(changeClozeContext).not.toHaveBeenCalled();
  });

  it('reuses a preview identity after a lost response and hides audio until reveal', async () => {
    render(<ClozeContextEditor targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Example 1' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Japanese sentence')).toHaveValue(original.published?.sentence)
    );
    const implementation = vi.mocked(changeClozeContext).getMockImplementation()!;
    let failed = false;
    vi.mocked(changeClozeContext).mockImplementation(async (...args) => {
      if (args[2].action === 'preview' && !failed) {
        failed = true;
        throw new Error('Connection lost');
      }
      return implementation(...args);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Preview example' }));
    await screen.findByRole('alert');
    const failedRequest = vi.mocked(changeClozeContext).mock.calls.at(-1);
    await userEvent.click(screen.getByRole('button', { name: 'Preview example' }));
    await screen.findByRole('region', { name: 'Preview example' });
    expect(vi.mocked(changeClozeContext).mock.calls.at(-1)).toEqual(failedRequest);
    expect(screen.queryByRole('button', { name: 'Sentence audio' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Reveal/ }));
    expect(screen.getByRole('button', { name: 'Sentence audio' })).toBeInTheDocument();
  });

  it('reloads the selected editor after a revision conflict', async () => {
    render(<ClozeContextEditor targetId="target-1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Example 1' }));
    vi.mocked(changeClozeContext).mockRejectedValueOnce(new Error('This context changed.'));
    await userEvent.click(screen.getByRole('button', { name: 'Disable example' }));
    await screen.findByRole('alert');
    vi.mocked(getClozeContexts).mockResolvedValueOnce({
      target: { id: 'target-1', label: '延期する', sense: 'postpone' },
      contexts: [{ ...original, editorVersion: 7, draft: { sentence: '新しい文。' } }],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Reload latest version' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Japanese sentence')).toHaveValue('新しい文。')
    );
  });
});
