import { describe, expect, it } from 'vitest';

import { DEFAULT_NARRATOR_VOICES, TTS_VOICES } from '@languageflow/shared/src/constants-new';
import { getSelectableTtsVoices } from '@languageflow/shared/src/voiceSelection';

import { buildStudyCardFormPayload, getStudyCardFormValues } from '../studyCardFormModel';

const clozeCardWithDerivedHint = () => ({
  id: 'card-1',
  noteId: 'note-1',
  cardType: 'cloze' as const,
  prompt: {
    clozeText: '母が帰る{{c1::まで}}、本を読みます。',
    clozeHint: '',
    clozeResolvedHint: 'the endpoint of an ongoing action',
  },
  answer: { restoredText: '母が帰るまで、本を読みます。' },
  state: { dueAt: null, queueState: 'new' as const, scheduler: null, source: {} },
  answerAudioSource: 'missing' as const,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

describe('studyCardFormModel', () => {
  it('keeps custom fronts but follows the main Japanese and reading by default', () => {
    const card = {
      ...clozeCardWithDerivedHint(),
      cardType: 'recognition' as const,
      prompt: { cueText: '会社', cueReading: '会社[かいしゃ]' },
      answer: { expression: '会社', expressionReading: '会社[かいしゃ]' },
    };
    const values = {
      ...getStudyCardFormValues({ card }),
      answerExpression: '校舎',
      answerReading: '校舎[こうしゃ]',
    };
    const result = buildStudyCardFormPayload(values, card);
    expect(result.prompt).toMatchObject({ cueText: '校舎', cueReading: null });
    expect(result.answer.expressionReading).toBe('校舎[こうしゃ]');
    const custom = {
      ...card,
      prompt: { ...card.prompt, cueText: 'これは？', cueMeaning: 'place' },
    };
    expect(
      buildStudyCardFormPayload(getStudyCardFormValues({ card: custom }), custom).prompt
    ).toMatchObject(custom.prompt);
  });

  it('preserves a display-only import when editing notes without touching the sentence', () => {
    const card = {
      ...clozeCardWithDerivedHint(),
      prompt: { clozeDisplayText: '母が帰る[...]、本を読みます。', clozeAnswerText: 'まで' },
    };
    const values = getStudyCardFormValues({ card });
    expect(values.cueText).toBe('母が帰る[まで]、本を読みます。');
    const result = buildStudyCardFormPayload({ ...values, notes: 'Keep the wording.' }, card);
    expect(result.prompt).toEqual(card.prompt);
    expect(result.answer.restoredText).toBe(card.answer.restoredText);
  });

  it.each([
    ['名詞', { cueMeaning: '名詞' }],
    ['company', { cueMeaning: null }],
    ['former description', { cueMeaning: null, legacyImageCueMeaning: 'former description' }],
  ] as const)(
    'keeps hidden image descriptions separate from visible hints (%s)',
    (cueMeaning, expected) => {
      const card = {
        ...clozeCardWithDerivedHint(),
        cardType: 'production' as const,
        prompt: {
          cueMeaning,
          cueImage: {
            url: '/photo.png',
            filename: 'photo.png',
            mediaKind: 'image' as const,
            source: 'generated' as const,
          },
        },
        answer: { expression: '会社', meaning: 'company' },
      };
      const values = getStudyCardFormValues({ card });
      const result = buildStudyCardFormPayload({ ...values, cueText: 'Where?' }, card);
      expect(result.prompt).toMatchObject({
        ...expected,
        cueText: 'Where?',
        cueImage: card.prompt.cueImage,
      });
    }
  );

  it('rebuilds the restored sentence and hidden answer from changed bracket spans', () => {
    const original = clozeCardWithDerivedHint();
    const card = {
      ...original,
      prompt: { ...original.prompt, clozeAnswerText: 'まで', clozeDisplayText: 'stale' },
    };
    const values = { ...getStudyCardFormValues({ card }), cueText: '明日[は]東京[へ]行く。' };
    const result = buildStudyCardFormPayload(values, card);
    expect(result.prompt).toMatchObject({
      clozeText: '明日{{c1::は}}東京{{c1::へ}}行く。',
      clozeAnswerText: 'へ',
    });
    expect(result.prompt).not.toHaveProperty('clozeDisplayText');
    expect(result.answer.restoredText).toBe('明日は東京へ行く。');
  });

  it('uses the server-provided default for new and voice-less cards', () => {
    const serverDefaultVoiceId = 'server-default-voice';
    expect(
      getStudyCardFormValues({ initialAnswerAudioVoiceId: serverDefaultVoiceId }).answerAudioVoiceId
    ).toBe(serverDefaultVoiceId);
    expect(
      getStudyCardFormValues({
        card: {
          id: 'card-voice-less',
          noteId: 'note-voice-less',
          cardType: 'recognition',
          prompt: { cueText: '会社' },
          answer: { expression: '会社' },
          state: {
            dueAt: null,
            queueState: 'new',
            scheduler: null,
            source: {},
          },
          answerAudioSource: 'missing',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        initialAnswerAudioVoiceId: serverDefaultVoiceId,
      }).answerAudioVoiceId
    ).toBe(serverDefaultVoiceId);
  });

  it('builds a recognition payload with null-normalized optional fields', () => {
    const payload = buildStudyCardFormPayload({
      cardType: 'recognition',
      cueText: '会社',
      cueReading: '',
      cueMeaning: '',
      answerExpression: '会社',
      answerReading: '',
      answerMeaning: 'company',
      answerAudioVoiceId: DEFAULT_NARRATOR_VOICES.ja,
      answerAudioTextOverride: '',
      notes: '',
      sentenceJp: '',
      sentenceEn: '',
    });

    expect(payload).toEqual({
      cardType: 'recognition',
      prompt: {
        cueText: '会社',
        cueReading: null,
        cueMeaning: null,
      },
      answer: {
        expression: '会社',
        expressionReading: null,
        meaning: 'company',
        answerAudioVoiceId: DEFAULT_NARRATOR_VOICES.ja,
        answerAudioTextOverride: null,
        sentenceJp: null,
        sentenceEn: null,
        notes: null,
      },
    });
  });

  it('builds a production payload with sentence fields preserved', () => {
    const payload = buildStudyCardFormPayload({
      cardType: 'production',
      cueText: 'company',
      cueReading: '',
      cueMeaning: 'hint',
      answerExpression: '会社',
      answerReading: '会社[かいしゃ]',
      answerMeaning: 'company',
      answerAudioVoiceId: 'ja-JP-Wavenet-D',
      answerAudioTextOverride: 'かいしゃ',
      notes: 'Use in business contexts.',
      sentenceJp: '会社に行きます。',
      sentenceEn: 'I am going to the company.',
    });

    expect(payload).toEqual({
      cardType: 'production',
      prompt: {
        cueText: 'company',
        cueReading: null,
        cueMeaning: 'hint',
      },
      answer: {
        expression: '会社',
        expressionReading: '会社[かいしゃ]',
        meaning: 'company',
        answerAudioVoiceId: 'ja-JP-Wavenet-D',
        answerAudioTextOverride: 'かいしゃ',
        sentenceJp: '会社に行きます。',
        sentenceEn: 'I am going to the company.',
        notes: 'Use in business contexts.',
      },
    });
  });

  it('does not carry cloze-only answer fields into non-cloze payloads', () => {
    const payload = buildStudyCardFormPayload(
      {
        cardType: 'recognition',
        cueText: '会社',
        cueReading: 'かいしゃ',
        cueMeaning: 'company',
        answerExpression: '会社',
        answerReading: '会社[かいしゃ]',
        answerMeaning: 'company',
        answerAudioVoiceId: DEFAULT_NARRATOR_VOICES.ja,
        answerAudioTextOverride: '',
        notes: '',
        sentenceJp: '',
        sentenceEn: '',
      },
      {
        id: 'card-1',
        noteId: 'note-1',
        cardType: 'recognition',
        prompt: {
          cueText: '会社',
          cueReading: 'かいしゃ',
        },
        answer: {
          expression: '会社',
          expressionReading: '会社[かいしゃ]',
          restoredText: '会社',
          restoredTextReading: '会社[かいしゃ]',
        },
        state: {
          dueAt: null,
          queueState: 'new',
          scheduler: null,
          source: {},
        },
        answerAudioSource: 'missing',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );

    expect(payload.answer).not.toHaveProperty('restoredText');
    expect(payload.answer).not.toHaveProperty('restoredTextReading');
  });

  it('keeps audio-recognition edit payloads audio-led without requiring prompt text', () => {
    const promptAudio = {
      filename: 'prompt.mp3',
      url: 'https://example.com/prompt.mp3',
      mediaKind: 'audio' as const,
      source: 'generated' as const,
    };
    const payload = buildStudyCardFormPayload(
      {
        cardType: 'recognition',
        cueText: '',
        cueReading: '',
        cueMeaning: '',
        answerExpression: '会社',
        answerReading: '会社[かいしゃ]',
        answerMeaning: 'company',
        answerAudioVoiceId: DEFAULT_NARRATOR_VOICES.ja,
        answerAudioTextOverride: '',
        notes: '',
        sentenceJp: '',
        sentenceEn: '',
      },
      {
        id: 'card-audio',
        noteId: 'note-audio',
        cardType: 'recognition',
        prompt: {
          cueAudio: promptAudio,
        },
        answer: {
          expression: '会社',
          expressionReading: '会社[かいしゃ]',
          meaning: 'company',
        },
        state: {
          dueAt: null,
          queueState: 'new',
          scheduler: null,
          source: {},
        },
        answerAudioSource: 'missing',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );

    expect(payload.prompt).toEqual({
      cueAudio: promptAudio,
      cueText: null,
      cueReading: null,
      cueMeaning: null,
    });
  });

  it('builds a cloze payload with null-normalized hint and notes', () => {
    const payload = buildStudyCardFormPayload({
      ...getStudyCardFormValues({
        initialCardType: 'cloze',
        initialAnswerAudioVoiceId: DEFAULT_NARRATOR_VOICES.ja,
      }),
      cueText: 'お風呂に虫[がいる]！',
      answerMeaning: 'There are bugs in the bath!',
    });

    expect(payload).toEqual({
      cardType: 'cloze',
      prompt: {
        clozeText: 'お風呂に虫{{c1::がいる}}！',
        clozeAnswerText: 'がいる',
        clozeHint: null,
      },
      answer: {
        restoredText: 'お風呂に虫がいる！',
        restoredTextReading: null,
        meaning: 'There are bugs in the bath!',
        answerAudioVoiceId: DEFAULT_NARRATOR_VOICES.ja,
        answerAudioTextOverride: null,
        notes: null,
      },
    });
  });

  it('hydrates edit values from an existing cloze card', () => {
    const values = getStudyCardFormValues({
      card: {
        id: 'card-1',
        noteId: 'note-1',
        cardType: 'cloze',
        prompt: {
          clozeText: 'お風呂に虫{{c1::がいる}}！',
          clozeResolvedHint: 'are',
        },
        answer: {
          restoredText: 'お風呂に虫がいる！',
          restoredTextReading: 'お風呂[ふろ]に虫[むし]がいる！',
          meaning: 'There are bugs in the bath!',
          answerAudioVoiceId: 'ja-JP-Neural2-B',
          answerAudioTextOverride: 'おふろにむしがいる',
          notes: 'Keep calm.',
        },
        state: {
          dueAt: null,
          queueState: 'new',
          scheduler: null,
          source: {},
        },
        answerAudioSource: 'missing',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    expect(values).toMatchObject({
      cardType: 'cloze',
      cueText: 'お風呂に虫[がいる]！',
      cueMeaning: 'are',
      answerExpression: 'お風呂に虫がいる！',
      answerReading: 'お風呂[ふろ]に虫[むし]がいる！',
      answerMeaning: 'There are bugs in the bath!',
      answerAudioVoiceId: 'ja-JP-Neural2-B',
      answerAudioTextOverride: 'おふろにむしがいる',
      notes: 'Keep calm.',
    });
  });

  it('shows the resolved cloze hint when an imported manual hint is blank', () => {
    const values = getStudyCardFormValues({
      card: {
        id: 'card-1',
        noteId: 'note-1',
        cardType: 'cloze',
        prompt: {
          clozeText: '母が帰る{{c1::まで}}、本を読みます。',
          clozeHint: '',
          clozeResolvedHint: 'the endpoint of an ongoing action',
        },
        answer: { restoredText: '母が帰るまで、本を読みます。' },
        state: { dueAt: null, queueState: 'new', scheduler: null, source: {} },
        answerAudioSource: 'missing',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    expect(values.cueMeaning).toBe('the endpoint of an ongoing action');
  });

  it('clears a derived cloze hint when the visible hint is edited', () => {
    const card = clozeCardWithDerivedHint();
    const values = getStudyCardFormValues({ card });

    const payload = buildStudyCardFormPayload(
      { ...values, cueMeaning: 'I will read a book until my mother comes home.' },
      card
    );

    expect(payload.prompt.clozeHint).toBe('I will read a book until my mother comes home.');
    expect(payload.prompt).not.toHaveProperty('clozeResolvedHint');
  });

  it('preserves a derived cloze hint when the visible hint is not edited', () => {
    const card = clozeCardWithDerivedHint();
    const values = getStudyCardFormValues({ card });

    const payload = buildStudyCardFormPayload(values, card);

    expect(payload.prompt.clozeResolvedHint).toBe('the endpoint of an ongoing action');
  });

  it('clears both cloze hint fields when the visible hint is removed', () => {
    const card = clozeCardWithDerivedHint();
    const values = getStudyCardFormValues({ card });

    const payload = buildStudyCardFormPayload({ ...values, cueMeaning: '' }, card);

    expect(payload.prompt.clozeHint).toBeNull();
    expect(payload.prompt).not.toHaveProperty('clozeResolvedHint');
  });

  it('offers only Fish voices while preserving legacy Japanese voices in the catalog', () => {
    const japaneseVoices = TTS_VOICES.ja.voices;
    const selectableJapaneseVoices = getSelectableTtsVoices('ja');
    const fishAudioVoiceIds = japaneseVoices
      .filter((voice) => voice.provider === 'fishaudio')
      .filter((voice) => !('hiddenFromPicker' in voice && voice.hiddenFromPicker))
      .map((voice) => voice.id);
    const selectableGoogleVoices = selectableJapaneseVoices.filter(
      (voice) => voice.provider === 'google'
    );

    expect(selectableJapaneseVoices.map((voice) => voice.id)).toEqual(
      expect.arrayContaining(fishAudioVoiceIds)
    );
    expect(selectableGoogleVoices).toEqual([]);
    expect(
      japaneseVoices
        .filter((voice) => 'hiddenFromPicker' in voice && voice.hiddenFromPicker)
        .map((voice) => voice.id)
    ).toEqual([
      'fishaudio:0dff3f6860294829b98f8c4501b2cf25',
      'fishaudio:abb4362e736f40b7b5716f4fafcafa9f',
      'fishaudio:b3e9710c629a472f8224e1c4975a869e',
      'fishaudio:297a6fd278df47c3b9da9bfdf55ac89a',
      'fishaudio:030fda5bec284b038ad930effd150f94',
      'ja-JP-Wavenet-A',
      'ja-JP-Wavenet-B',
      'ja-JP-Neural2-B',
      'ja-JP-Wavenet-C',
      'ja-JP-Wavenet-D',
      'ja-JP-Neural2-C',
      'ja-JP-Neural2-D',
      'Takumi',
      'Kazuha',
      'Tomoko',
    ]);
  });
});
