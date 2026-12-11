import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  deriveClozePresentation,
  normalizeLooseClozeText,
} from '@languageflow/shared/src/studyCloze';
import type {
  StudyAnswerPayload,
  StudyCardCreationKind,
  StudyCardSummary,
  StudyCardType,
  StudyPromptPayload,
} from '@languageflow/shared/src/types';

import { isAudioLedPromptCard } from './studyCardUtils';

export interface StudyCardFormValues {
  cardType: StudyCardType;
  cueText: string;
  cueReading: string;
  cueMeaning: string;
  answerExpression: string;
  answerReading: string;
  answerMeaning: string;
  answerAudioVoiceId: string;
  answerAudioTextOverride: string;
  notes: string;
  sentenceJp: string;
  sentenceEn: string;
}

export interface StudyCardFormPayload {
  cardType: StudyCardType;
  prompt: StudyPromptPayload;
  answer: StudyAnswerPayload;
}

export interface StudyCardFormConfig {
  card?: StudyCardSummary;
  initialCardType?: StudyCardType;
  initialAnswerAudioVoiceId?: string;
  creationKind?: StudyCardCreationKind;
}

const emptyToNull = (value: string) => (value === '' ? null : value);

export function studyCardEditorKind(card: StudyCardSummary): StudyCardCreationKind {
  if (card.cardType === 'cloze') return 'cloze';
  if (card.cardType === 'production')
    return card.prompt.cueImage ? 'production-image' : 'production-text';
  return isAudioLedPromptCard(card) ? 'audio-recognition' : 'text-recognition';
}

// Keep imported markup intact if converting to shorthand would lose an index, hint or literal brackets.
function editableCloze(text = '') {
  const shorthand = text.replace(/\{\{c1::([^:{}[\]]+)\}\}/g, '[$1]');
  return normalizeLooseClozeText(shorthand) === text ? shorthand : text;
}

function clozeSentence({ prompt, answer }: StudyCardFormPayload) {
  if (prompt.clozeText) return editableCloze(prompt.clozeText);
  const restored = answer.restoredText ?? '';
  const [before, after, extra] = (prompt.clozeDisplayText ?? '').split('[...]');
  if (after === undefined || extra !== undefined) return restored;
  if (!restored.startsWith(before) || !restored.endsWith(after)) return restored;
  const hidden = restored.slice(before.length, restored.length - after.length);
  return `${before}[${hidden}]${after}`;
}

function clozeHint(prompt: StudyPromptPayload) {
  return prompt.clozeHint?.trim() || prompt.clozeResolvedHint?.trim() || '';
}

function displayOverride(value: string | null | undefined, fallback: string | null | undefined) {
  return value === fallback ? '' : (value ?? '');
}

function frontHint({ prompt, answer }: StudyCardSummary, kind: StudyCardCreationKind) {
  const imageOnly = kind === 'production-image' && !prompt.cueText;
  if (imageOnly && prompt.cueMeaning === answer.meaning) return '';
  return prompt.cueMeaning ?? '';
}

function frontValues(card: StudyCardSummary, kind: StudyCardCreationKind) {
  const { prompt, answer } = card;
  if (kind === 'cloze') {
    return { cueText: clozeSentence(card), cueReading: '', cueMeaning: clozeHint(prompt) };
  }
  const isRead = kind === 'text-recognition';
  const defaultText = isRead ? answer.expression : null;
  const defaultReading = isRead ? answer.expressionReading : null;
  return {
    cueText: displayOverride(prompt.cueText, defaultText),
    cueReading: displayOverride(prompt.cueReading, defaultReading),
    cueMeaning: frontHint(card, kind),
  };
}

function answerValues(answer: StudyAnswerPayload, defaultVoice: string) {
  return {
    answerMeaning: answer.meaning ?? '',
    answerAudioVoiceId: answer.answerAudioVoiceId ?? defaultVoice,
    answerAudioTextOverride: answer.answerAudioTextOverride ?? '',
    notes: answer.notes ?? '',
    sentenceJp: answer.sentenceJp ?? '',
    sentenceEn: answer.sentenceEn ?? '',
  };
}

export function isIncompleteCloze(value: string) {
  const derived = deriveClozePresentation(value);
  return !derived.answerText?.trim() || derived.malformedMarkup;
}

export const getStudyCardFormValues = ({
  card,
  creationKind,
  initialCardType = 'recognition',
  initialAnswerAudioVoiceId = '',
}: StudyCardFormConfig = {}): StudyCardFormValues => {
  const cardType = card?.cardType ?? initialCardType;
  const answer = card?.answer ?? {};
  const front = card
    ? frontValues(card, creationKind ?? studyCardEditorKind(card))
    : { cueText: '', cueReading: '', cueMeaning: '' };
  const cloze = cardType === 'cloze';
  return {
    cardType,
    ...front,
    answerExpression: (cloze ? answer.restoredText : answer.expression) ?? '',
    answerReading: (cloze ? answer.restoredTextReading : answer.expressionReading) ?? '',
    ...answerValues(answer, initialAnswerAudioVoiceId),
  };
};

function commonAnswer(values: StudyCardFormValues, previous: StudyAnswerPayload) {
  return {
    ...previous,
    meaning: emptyToNull(values.answerMeaning),
    answerAudioVoiceId: emptyToNull(values.answerAudioVoiceId),
    answerAudioTextOverride: emptyToNull(values.answerAudioTextOverride),
    notes: emptyToNull(values.notes),
  };
}

function updateClozeHint(
  previous: StudyPromptPayload | undefined,
  value: string
): StudyPromptPayload {
  if (previous && value === clozeHint(previous)) return { ...previous };
  const prompt = { ...previous, clozeHint: emptyToNull(value.trim()) };
  delete prompt.clozeResolvedHint;
  return prompt;
}

function clozePayload(
  values: StudyCardFormValues,
  card?: StudyCardFormPayload
): StudyCardFormPayload {
  const derived = deriveClozePresentation(values.cueText);
  // Falling back to a display-only import must not rewrite the original when editing notes.
  const changed = !card || values.cueText !== clozeSentence(card);
  const prompt = updateClozeHint(card?.prompt, values.cueMeaning);
  if (changed) {
    prompt.clozeText = derived.normalizedClozeText;
    delete prompt.clozeDisplayText;
    prompt.clozeAnswerText = derived.answerText;
  }
  return {
    cardType: 'cloze',
    prompt,
    answer: {
      ...commonAnswer(values, card?.answer ?? {}),
      restoredText: changed
        ? derived.restoredText
        : (card?.answer.restoredText ?? derived.restoredText),
      restoredTextReading: emptyToNull(values.answerReading),
    },
  };
}

function standardAnswer(values: StudyCardFormValues, previous: StudyAnswerPayload) {
  const answer = commonAnswer(values, previous);
  if (previous.restoredText === previous.expression) delete answer.restoredText;
  if (previous.restoredTextReading === previous.expressionReading)
    delete answer.restoredTextReading;
  if (values.sentenceJp !== (previous.sentenceJp ?? '')) delete answer.sentenceJpKana;
  return {
    ...answer,
    expression: values.answerExpression,
    expressionReading: emptyToNull(values.answerReading),
    sentenceJp: emptyToNull(values.sentenceJp),
    sentenceEn: emptyToNull(values.sentenceEn),
  };
}

export function defaultCueText(values: StudyCardFormValues, kind?: StudyCardCreationKind) {
  if (values.cardType === 'recognition') return values.answerExpression;
  if (kind === 'production-text' && !values.cueMeaning) return values.answerMeaning;
  return '';
}

function standardPrompt(
  values: StudyCardFormValues,
  previous: StudyPromptPayload,
  kind?: StudyCardCreationKind
) {
  // Audio-led cards have no editable front text. Keep imported metadata untouched.
  if (kind === 'audio-recognition')
    return { cueText: null, cueReading: null, cueMeaning: null, ...previous };
  const fallback = defaultCueText(values, kind);
  return {
    ...previous,
    cueText: emptyToNull(values.cueText || fallback),
    cueReading: emptyToNull(values.cueReading),
    cueMeaning: emptyToNull(values.cueMeaning),
  };
}

export const buildStudyCardFormPayload = (
  values: StudyCardFormValues,
  card?: StudyCardSummary,
  kind = card ? studyCardEditorKind(card) : undefined
): StudyCardFormPayload => {
  if (values.cardType === 'cloze') return clozePayload(values, card);
  return {
    cardType: values.cardType,
    prompt: standardPrompt(values, card?.prompt ?? {}, kind),
    answer: standardAnswer(values, card?.answer ?? {}),
  };
};

export const useStudyCardForm = ({
  card,
  initialCardType,
  initialAnswerAudioVoiceId,
}: StudyCardFormConfig) => {
  const baseValues = useMemo(
    () => getStudyCardFormValues({ card, initialCardType, initialAnswerAudioVoiceId }),
    [card, initialAnswerAudioVoiceId, initialCardType]
  );
  const [values, setValues] = useState<StudyCardFormValues>(baseValues);

  useEffect(() => {
    setValues(baseValues);
  }, [baseValues]);

  const setField = useCallback(
    <K extends keyof StudyCardFormValues>(field: K, value: StudyCardFormValues[K]) => {
      setValues((current) => ({
        ...current,
        [field]: value,
      }));
    },
    []
  );

  const setCardType = useCallback((cardType: StudyCardType) => {
    setValues((current) => ({
      ...current,
      cardType,
    }));
  }, []);

  const reset = useCallback(() => {
    setValues(getStudyCardFormValues({ card, initialCardType, initialAnswerAudioVoiceId }));
  }, [card, initialAnswerAudioVoiceId, initialCardType]);

  const buildPayload = useCallback(
    (kind?: StudyCardCreationKind) => buildStudyCardFormPayload(values, card, kind),
    [card, values]
  );

  return {
    values,
    isCloze: values.cardType === 'cloze',
    setField,
    setValues,
    setCardType,
    reset,
    buildPayload,
  };
};
