import { z } from 'zod';
import { JsonRequestError } from './apiClient';
import type { ClozeConversionDefinition, ConversionPreviewReceipt } from './clozeConversionApi';

const identity = z.string().regex(/^[0-9a-hjkmnp-tv-z]{26}$/);
const definitionSchema = z.object({
  targetId: identity,
  productionCardId: identity,
  recognitionCardIds: z.array(identity).max(30),
  retireProductionCardIds: z.array(identity).max(30),
  label: z.string(),
  reading: z.string(),
  sense: z.string(),
  timeZone: z.string(),
  roles: z.record(z.string(), z.enum(['audio', 'meaning', 'reading', 'comprehension'])),
  contexts: z
    .array(
      z.object({
        id: identity,
        sourceCardId: identity,
        sourceRevision: z.number().int().nonnegative(),
        content: z.object({ sentence: z.string() }).passthrough(),
      })
    )
    .min(1)
    .max(30),
});
const pendingSchema = z.object({
  id: identity,
  definition: definitionSchema,
  receipt: z.object({ previewId: identity, previewedAt: z.string().datetime() }).optional(),
  rejected: z.boolean().optional(),
});
export interface PendingClozeConversion {
  id: string;
  definition: ClozeConversionDefinition;
  receipt?: ConversionPreviewReceipt;
  rejected?: boolean;
}
export default class ClozeConversionStorage {
  constructor(private readonly owner: string) {}

  private get prefix() {
    return `cloze-conversion:${encodeURIComponent(this.owner)}:`;
  }

  private key(id: string) {
    return `${this.prefix}${id}`;
  }

  pending(): PendingClozeConversion[] {
    return Object.keys(localStorage)
      .filter((value) => value.startsWith(this.prefix))
      .sort()
      .map((value) => {
        const pending = pendingSchema.parse(JSON.parse(localStorage.getItem(value) ?? 'null'));
        if (value !== this.key(pending.id))
          throw new Error('Stored conversion identity is damaged.');
        return pending as PendingClozeConversion;
      });
  }

  save(pending: PendingClozeConversion) {
    pendingSchema.parse(pending);
    const previous = localStorage.getItem(this.key(pending.id));
    if (previous) {
      const saved = pendingSchema.parse(JSON.parse(previous));
      if (
        JSON.stringify(saved.definition) !== JSON.stringify(pendingSchema.parse(pending).definition)
      )
        throw new Error('A conversion cannot change its saved choices.');
      if (saved.receipt && JSON.stringify(saved.receipt) !== JSON.stringify(pending.receipt))
        throw new Error('A submitted conversion must be retried before starting again.');
    }
    localStorage.setItem(this.key(pending.id), JSON.stringify(pending));
  }

  remove(selection: { id: string; applied?: boolean }) {
    const previous = localStorage.getItem(this.key(selection.id));
    const saved = previous ? pendingSchema.parse(JSON.parse(previous)) : null;
    const submitted = saved?.receipt && !saved.rejected;
    if (!selection.applied && submitted)
      throw new Error('Retry the submitted conversion before starting again.');
    localStorage.removeItem(this.key(selection.id));
  }

  reject(pending: PendingClozeConversion, failure: unknown) {
    if (!(failure instanceof JsonRequestError) || failure.status !== 409) return null;
    const payload = z.object({ reason: z.string() }).safeParse(failure.payload);
    if (!payload.success) return null;
    const definite = [
      'conversion_stale',
      'conversion_identity_used',
      'word_already_converted',
      'conversion_target_deleted',
    ];
    if (!definite.includes(payload.data.reason)) return null;
    const rejected = { ...pending, rejected: true };
    this.save(rejected);
    return rejected;
  }
}
