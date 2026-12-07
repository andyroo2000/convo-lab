import type { StudyCardSummary } from '@languageflow/shared/src/types';
import type { ClozeContextContent } from './clozeContextApi';

const firstText = (...values: Array<string | null | undefined>) => values.find(Boolean);
function conversionBlank(card: StudyCardSummary) {
  if (card.cardType !== 'cloze' || card.revision === undefined)
    throw new Error('clozeConversion.invalidCloze');
  const text = card.prompt.clozeText ?? '';
  const matches = [...text.matchAll(/\{\{c\d+::([^{}:]+)(?:::[^{}]*)?\}\}/gu)];
  if (matches.length !== 1) throw new Error('clozeConversion.invalidCloze');
  const [match] = matches;
  const sentence = text.replace(match[0], match[1]);
  if (sentence.includes('{{')) throw new Error('clozeConversion.invalidCloze');
  return {
    sentence,
    blank_start: Array.from(text.slice(0, match.index)).length,
    blank_length: Array.from(match[1]).length,
  };
}

function conversionMedia(card: StudyCardSummary) {
  const reading = firstText(card.answer.restoredTextReading, card.answer.expressionReading);
  const translation = firstText(card.answer.sentenceEn, card.answer.meaning);
  const audio = card.answer.answerAudio ?? card.prompt.cueAudio;
  if (![reading, translation, audio?.id].every(Boolean))
    throw new Error('clozeConversion.incompleteContext');
  return { reading, translation, audio_asset_id: audio!.id };
}

export default function contextFromConversionCard(card: StudyCardSummary): ClozeContextContent {
  const blank = conversionBlank(card);
  return {
    ...blank,
    ...conversionMedia(card),
    audio_text: blank.sentence,
    cue: card.prompt.clozeHint,
    voice_id: card.answer.answerAudioVoiceId,
    source_reference: card.bookSource?.reference,
  };
}
