import type { ClozeContextContent } from '../../lib/clozeContextApi';
import { clozeParts, clozeSelection } from './clozeContextSelection';

export function markBlank(content: ClozeContextContent) {
  const { before, answer, after } = clozeParts(content);
  return answer ? `${before}[${answer}]${after}` : content.sentence;
}

function parseBlank(text: string) {
  const match = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/u.exec(text);
  if (!match || !match[2].trim()) return null;
  const [, before, answer, after] = match;
  const sentence = before + answer + after;
  return { sentence, ...clozeSelection(sentence, before.length, before.length + answer.length) };
}

export function exampleContent(
  original: ClozeContextContent,
  fields: ClozeContextContent,
  text: string
) {
  // Preserve existing offsets for imported sentences containing literal brackets.
  const sentence = text === markBlank(original) ? original : parseBlank(text);
  if (!sentence?.blank_length) return null;
  const content = {
    ...fields,
    sentence: sentence.sentence,
    blank_start: sentence.blank_start,
    blank_length: sentence.blank_length,
  };
  const sameSpeech =
    content.sentence === original.sentence &&
    content.voice_id === original.voice_id &&
    content.pronunciation === original.pronunciation;
  if (!sameSpeech || original.audio_text !== content.sentence) {
    return { ...content, audio_asset_id: null, audio_text: null };
  }
  return { ...content, audio_asset_id: original.audio_asset_id, audio_text: original.audio_text };
}
