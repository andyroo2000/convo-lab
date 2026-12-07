import { ulid } from 'ulid';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import contextFromConversionCard from './clozeConversionContext';
import type { ClozeConversionDefinition, ConversionRole } from './clozeConversionApi';

export const conversionCardId = (card: StudyCardSummary) => (card.syncId ?? card.id).toLowerCase();
const firstText = (...values: Array<string | null | undefined>) => values.find(Boolean);
export const conversionCardLabel = (card: StudyCardSummary) =>
  firstText(card.answer.restoredText, card.answer.expression, card.prompt.cueText, card.id)!;

export interface ConversionChoices {
  cards: StudyCardSummary[];
  anchorId: string;
  label: string;
  reading: string;
  sense: string;
  timeZone: string;
  roles: Record<string, ConversionRole>;
}

function assertUnconvertedCards(cards: StudyCardSummary[]) {
  if (cards.some((card) => !['cloze', 'recognition'].includes(card.cardType)))
    throw new Error('clozeConversion.invalidCloze');
  if (cards.some((card) => card.clozeTargetId)) throw new Error('clozeConversion.alreadyConverted');
  if (new Set(cards.map(conversionCardId)).size !== cards.length)
    throw new Error('clozeConversion.invalidCloze');
}

function conversionCards(choices: ConversionChoices) {
  assertUnconvertedCards(choices.cards);
  const production = choices.cards.filter((card) => card.cardType === 'cloze');
  const recognition = choices.cards.filter((card) => card.cardType === 'recognition');
  if (!production.some((card) => conversionCardId(card) === choices.anchorId))
    throw new Error('clozeConversion.chooseAnchor');
  if (production.length > 30 || recognition.length > 30) throw new Error('clozeConversion.tooMany');
  return { production, recognition };
}

export function buildClozeConversion(choices: ConversionChoices): ClozeConversionDefinition {
  const { production, recognition } = conversionCards(choices);
  return {
    targetId: ulid().toLowerCase(),
    productionCardId: choices.anchorId,
    recognitionCardIds: recognition.map(conversionCardId),
    retireProductionCardIds: production
      .map(conversionCardId)
      .filter((id) => id !== choices.anchorId),
    label: choices.label.trim(),
    reading: choices.reading.trim(),
    sense: choices.sense.trim(),
    timeZone: choices.timeZone,
    roles: Object.fromEntries(
      recognition.map((card) => {
        const id = conversionCardId(card);
        return [id, choices.roles[id] ?? 'comprehension'];
      })
    ),
    contexts: production.map((card) => ({
      id: ulid().toLowerCase(),
      content: contextFromConversionCard(card),
      sourceCardId: conversionCardId(card),
      sourceRevision: card.revision!,
    })),
  };
}

export function conversionDueDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : '—';
}
