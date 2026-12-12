import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import StudyCardEditor from '../StudyCardEditor';

vi.mock('../../common/VoicePreview', () => ({
  default: ({ voiceId }: { voiceId: string }) => <span data-testid="voice-preview">{voiceId}</span>,
}));

const audioPrompt = {
  filename: 'prompt.mp3',
  url: 'https://example.com/prompt.mp3',
  mediaKind: 'audio' as const,
  source: 'generated' as const,
};

const audioRecognitionCard = {
  id: 'card-audio',
  noteId: 'note-audio',
  cardType: 'recognition' as const,
  prompt: {
    cueAudio: audioPrompt,
  },
  answer: {
    expression: '会社',
    expressionReading: '会社[かいしゃ]',
    meaning: 'company',
    answerAudioVoiceId: 'fishaudio:79a125e8a44f43d5a0cbef50b4f86f7a',
  },
  state: {
    dueAt: null,
    queueState: 'new' as const,
    scheduler: null,
    source: {},
  },
  answerAudioSource: 'missing' as const,
  createdAt: new Date('2026-04-01T00:00:00.000Z').toISOString(),
  updatedAt: new Date('2026-04-12T00:00:00.000Z').toISOString(),
};

const imageRef = {
  id: 'image-1',
  filename: 'piano.webp',
  url: 'https://example.com/piano.webp',
  mediaKind: 'image' as const,
  source: 'generated' as const,
};

describe('StudyCardEditor', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      value: vi.fn(),
    });
  });

  it('keeps prompt audio playable on either side without adding an answer copy', async () => {
    const onSave = vi.fn();
    render(<StudyCardEditor card={audioRecognitionCard} onCancel={vi.fn()} onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    expect(onSave.mock.calls[0][0].answer).not.toHaveProperty('answerAudio');
    await userEvent.click(screen.getByRole('button', { name: 'Preview card' }));
    expect(screen.getByTestId('study-prompt-audio-source')).toHaveAttribute('src', audioPrompt.url);
    await userEvent.click(screen.getByRole('button', { name: 'Answer' }));
    expect(screen.getByTestId('study-answer-audio-source')).toHaveAttribute('src', audioPrompt.url);
  });

  it.each([undefined, 'default-voice'])(
    'does not add a voice when editing notes with default %s',
    async (defaultVoice) => {
      const card = { ...audioRecognitionCard, answer: { expression: '会社' } };
      const onSave = vi.fn();
      render(
        <StudyCardEditor
          card={card}
          onSave={onSave}
          onCancel={vi.fn()}
          defaultAnswerAudioVoiceId={defaultVoice}
        />
      );
      await userEvent.type(screen.getByLabelText('Notes'), 'Updated');
      await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
      expect(onSave.mock.calls[0][0].answer).not.toHaveProperty('answerAudioVoiceId');
    }
  );

  it('preserves independent front and back assets when editing notes', async () => {
    const onSave = vi.fn();
    const card = {
      ...audioRecognitionCard,
      prompt: { cueAudio: audioPrompt, cueImage: imageRef },
      answer: {
        ...audioRecognitionCard.answer,
        answerAudio: { ...audioPrompt, url: '/answer.mp3' },
        answerImage: { ...imageRef, url: '/answer.webp' },
        sentenceJpKana: 'かいしゃ',
        metadata: { source: 'import' },
      },
    };
    render(<StudyCardEditor card={card} onCancel={vi.fn()} onSave={onSave} />);
    await userEvent.type(screen.getByLabelText('Notes'), 'Updated');
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    expect(onSave.mock.calls[0][0]).toMatchObject({
      prompt: card.prompt,
      answer: { ...card.answer, notes: 'Updated' },
    });
  });

  it('previews the image and optional text without revealing the answer', async () => {
    const card = {
      ...audioRecognitionCard,
      cardType: 'production' as const,
      prompt: { cueImage: imageRef, cueMeaning: 'company' },
    };
    const onSave = vi.fn();
    render(<StudyCardEditor card={card} onCancel={vi.fn()} onSave={onSave} />);
    const hint = screen.getByLabelText('Front text (optional)');
    expect(hint).not.toBeRequired();
    await userEvent.type(hint, 'Where does she work?');
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    expect(onSave.mock.calls[0][0].prompt).toMatchObject({
      cueImage: imageRef,
      cueText: 'Where does she work?',
      cueMeaning: null,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Preview card' }));
    expect(screen.getByAltText('Study prompt')).toHaveAttribute('src', imageRef.url);
    expect(screen.getByTestId('study-front-heading')).toHaveTextContent('Where does she work?');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('company');
  });

  it('saves audio-recognition cards without requiring or adding prompt text', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(<StudyCardEditor card={audioRecognitionCard} onCancel={vi.fn()} onSave={onSave} />);

    expect(screen.queryByLabelText('Custom front')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Image prompt')).toHaveValue(
      'A clear natural real-world image representing 会社 (company).'
    );
    expect(screen.getByLabelText('Image placement')).toHaveValue('none');

    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        prompt: expect.objectContaining({
          cueAudio: audioPrompt,
          cueText: null,
        }),
        answer: expect.objectContaining({
          expression: '会社',
        }),
      });
    });
  });

  it('explicitly moves an audio-recognition card image between prompt and answer placement', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const card = {
      ...audioRecognitionCard,
      prompt: {
        ...audioRecognitionCard.prompt,
        cueImage: imageRef,
      },
    };

    render(<StudyCardEditor card={card} onCancel={vi.fn()} onSave={onSave} />);

    await userEvent.selectOptions(screen.getByLabelText('Image placement'), 'answer');
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        prompt: expect.objectContaining({
          cueAudio: audioPrompt,
          cueImage: null,
          cueText: null,
        }),
        answer: expect.objectContaining({
          answerImage: imageRef,
          expression: '会社',
        }),
      });
    });
  });

  it.each(['prompt', 'answer', 'both'] as const)(
    'generates a first image on %s with a blank prompt, then offers regeneration',
    async (imageRole) => {
      const onRegenerateImage = vi.fn().mockResolvedValue({
        ...audioRecognitionCard,
        prompt: { ...audioRecognitionCard.prompt, cueImage: imageRef },
        answer: { ...audioRecognitionCard.answer, answerImage: imageRef },
      });
      const onSave = vi.fn();
      render(
        <StudyCardEditor
          card={audioRecognitionCard}
          onCancel={vi.fn()}
          onSave={onSave}
          onRegenerateImage={onRegenerateImage}
        />
      );
      await userEvent.click(screen.getByText('Image settings'));
      expect(screen.getByRole('button', { name: 'Generate image' })).toBeDisabled();
      await userEvent.selectOptions(screen.getByLabelText('Image placement'), imageRole);
      await userEvent.clear(screen.getByLabelText('Image prompt'));
      await userEvent.click(screen.getByRole('button', { name: 'Generate image' }));
      expect(onRegenerateImage).toHaveBeenCalledWith({
        imageRole,
        imagePrompt: 'A clear natural real-world image representing 会社 (company).',
      });
      expect(await screen.findByRole('button', { name: 'Regenerate image' })).toBeEnabled();
      await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
      expect(onSave).toHaveBeenCalledWith({
        prompt: expect.objectContaining({ cueImage: imageRole === 'answer' ? null : imageRef }),
        answer: expect.objectContaining({ answerImage: imageRole === 'prompt' ? null : imageRef }),
      });
      await userEvent.selectOptions(screen.getByLabelText('Image placement'), 'none');
      expect(screen.getByRole('button', { name: 'Regenerate image' })).toBeDisabled();
    }
  );

  it('preserves unsaved fields when the generated image refreshes the card', async () => {
    const generatedCard = {
      ...audioRecognitionCard,
      revision: 5,
      answer: { ...audioRecognitionCard.answer, answerImage: imageRef },
    };
    const props = {
      card: audioRecognitionCard,
      onCancel: vi.fn(),
      onSave: vi.fn(),
      onRegenerateImage: vi.fn().mockResolvedValue(generatedCard),
    };
    const { rerender } = render(<StudyCardEditor {...props} />);
    const meaning = screen.getByDisplayValue('company');
    await userEvent.clear(meaning);
    await userEvent.type(meaning, 'A company.');
    await userEvent.click(screen.getByText('Image settings'));
    await userEvent.selectOptions(screen.getByLabelText('Image placement'), 'answer');
    await userEvent.click(screen.getByRole('button', { name: 'Generate image' }));
    rerender(<StudyCardEditor {...props} card={generatedCard} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    expect(props.onSave).toHaveBeenCalledWith({
      prompt: expect.anything(),
      answer: expect.objectContaining({ meaning: 'A company.', answerImage: imageRef }),
    });
  });

  it('shows generating state for an image-less card and preserves an explicit image prompt', async () => {
    const onRegenerateImage = vi.fn();
    const props = {
      card: audioRecognitionCard,
      onCancel: vi.fn(),
      onSave: vi.fn(),
      onRegenerateImage,
    };
    const { rerender } = render(<StudyCardEditor {...props} />);
    await userEvent.click(screen.getByText('Image settings'));
    await userEvent.selectOptions(screen.getByLabelText('Image placement'), 'answer');
    await userEvent.clear(screen.getByLabelText('Image prompt'));
    await userEvent.type(screen.getByLabelText('Image prompt'), 'A friendly kappa.');
    await userEvent.click(screen.getByRole('button', { name: 'Generate image' }));
    expect(onRegenerateImage).toHaveBeenCalledWith({
      imageRole: 'answer',
      imagePrompt: 'A friendly kappa.',
    });
    rerender(<StudyCardEditor {...props} isRegeneratingImage />);
    expect(screen.getByRole('button', { name: 'Generating image…' })).toBeDisabled();
  });

  it.each([
    'Captured from Episode 1',
    'Captured from Episode 1 — https://www.netflix.com/watch/123?trackId=456',
    'Captured from A lesson — https://www.youtube.com/watch?v=lesson',
  ])('keeps captured screenshots editable without image generation: %s', async (notes) => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const card = {
      ...audioRecognitionCard,
      prompt: { ...audioRecognitionCard.prompt, cueImage: imageRef },
      answer: { ...audioRecognitionCard.answer, notes },
    };
    render(<StudyCardEditor card={card} onCancel={vi.fn()} onSave={onSave} />);

    expect(screen.queryByLabelText('Image prompt')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Regenerate image' })).not.toBeInTheDocument();
    expect(screen.getByAltText('Current card image')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Image placement'), 'answer');
    await userEvent.click(screen.getByRole('button', { name: 'Save card' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        prompt: expect.objectContaining({ cueImage: null, cueAudio: audioPrompt }),
        answer: expect.objectContaining({ answerImage: imageRef, notes }),
      })
    );
  });
});
