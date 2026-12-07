import { ulid } from 'ulid';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import { buildClozeConversion } from '../clozeConversionDraft';

export default function conversionFixture() {
  const card = {
    id: 'legacy-123',
    syncId: ulid().toLowerCase(),
    revision: 0,
    cardType: 'cloze',
    prompt: { clozeText: '😀試合を{{c1::延期した}}。' },
    answer: {
      restoredText: '😀試合を延期した。',
      restoredTextReading: '😀試合[しあい]を延期[えんき]した。',
      sentenceEn: 'We postponed the game.',
      answerAudio: { id: ulid().toLowerCase() },
    },
    state: { queueState: 'review', dueAt: '2026-12-10T12:00:00Z' },
  } as StudyCardSummary;
  const definition = buildClozeConversion({
    cards: [card],
    anchorId: card.syncId!,
    label: '延期する',
    reading: 'えんきする',
    sense: 'postpone',
    timeZone: 'America/New_York',
    roles: {},
  });
  return { card, definition };
}
