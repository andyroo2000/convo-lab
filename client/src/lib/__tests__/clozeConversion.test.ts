import { beforeEach, expect, it } from 'vitest';
import { ulid } from 'ulid';
import contextFromConversionCard from '../clozeConversionContext';
import { buildClozeConversion } from '../clozeConversionDraft';
import ClozeConversionStorage from '../clozeConversionStorage';
import conversionFixture from './clozeConversionFixture';

beforeEach(() => localStorage.clear());
it('uses Unicode scalar blank positions and canonical source IDs, including revision zero', () => {
  const { card, definition } = conversionFixture();
  expect(definition.productionCardId).toBe(card.syncId);
  expect(definition.contexts[0]).toMatchObject({
    sourceCardId: card.syncId,
    sourceRevision: 0,
    content: { sentence: '😀試合を延期した。', blank_start: 4, blank_length: 4 },
  });
});
it('rejects ambiguous clozes and incomplete audio instead of silently converting them', () => {
  const { card } = conversionFixture();
  expect(() =>
    contextFromConversionCard({ ...card, prompt: { clozeText: '{{c1::雨}}の{{c2::日}}' } })
  ).toThrow('invalidCloze');
  expect(() =>
    contextFromConversionCard({ ...card, answer: { ...card.answer, answerAudio: null } })
  ).toThrow('incompleteContext');
});
it('keeps the selected production anchor and protects unspecified recognition objectives', () => {
  const { card } = conversionFixture();
  const duplicate = { ...card, syncId: ulid().toLowerCase() };
  const recognition = { ...card, syncId: ulid().toLowerCase(), cardType: 'recognition' as const };
  const definition = buildClozeConversion({
    cards: [card, duplicate, recognition],
    anchorId: duplicate.syncId,
    label: '延期する',
    reading: 'えんきする',
    sense: 'postpone',
    timeZone: 'UTC',
    roles: {},
  });
  expect(definition.retireProductionCardIds).toEqual([card.syncId]);
  expect(definition.roles[recognition.syncId]).toBe('comprehension');
});
it('isolates saved plans by owner and retains independent tab requests', () => {
  const { definition } = conversionFixture();
  const first = { id: ulid().toLowerCase(), definition };
  const second = { id: ulid().toLowerCase(), definition };
  new ClozeConversionStorage('owner').save(first);
  new ClozeConversionStorage('owner').save(second);
  expect(new ClozeConversionStorage('other').pending()).toEqual([]);
  new ClozeConversionStorage('owner').remove({ id: first.id });
  expect(new ClozeConversionStorage('owner').pending()).toEqual([second]);
});
it('prevents another tab from replacing or discarding an uncertain submitted request', () => {
  const { definition } = conversionFixture();
  const draft = { id: ulid().toLowerCase(), definition };
  const submitted = {
    ...draft,
    receipt: { previewId: ulid().toLowerCase(), previewedAt: new Date().toISOString() },
  };
  new ClozeConversionStorage('owner').save(submitted);
  expect(() => new ClozeConversionStorage('owner').save(draft)).toThrow('retried');
  expect(() => new ClozeConversionStorage('owner').remove({ id: draft.id })).toThrow('Retry');
  new ClozeConversionStorage('owner').save(submitted);
  expect(new ClozeConversionStorage('owner').pending()).toEqual([submitted]);
});
