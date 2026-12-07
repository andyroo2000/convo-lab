import type { ClozeContextContent } from '../../lib/clozeContextApi';

// Browser selections use UTF-16; the API contract counts Unicode code points.
export function clozeSelection(sentence: string, start: number, end: number) {
  return {
    blank_start: Array.from(sentence.slice(0, start)).length,
    blank_length: Array.from(sentence.slice(start, end)).length,
  };
}

export function clozeParts(content: ClozeContextContent) {
  const characters = Array.from(content.sentence);
  const start = content.blank_start ?? 0;
  const length = content.blank_length ?? 0;
  return {
    before: characters.slice(0, start).join(''),
    answer: characters.slice(start, start + length).join(''),
    after: characters.slice(start + length).join(''),
  };
}

export function changeClozeSentence(
  content: ClozeContextContent,
  sentence: string
): ClozeContextContent {
  return {
    ...content,
    sentence,
    blank_start: null,
    blank_length: null,
    audio_asset_id: null,
    audio_text: null,
  };
}
