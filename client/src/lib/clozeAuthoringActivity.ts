import { z } from 'zod';
import { ulid } from 'ulid';
import { requestJson } from './apiClient';

const schema = z.object({
  id: z.string().min(1),
  targetId: z.string().min(1),
  kind: z.enum(['audio', 'preview']),
  occurredAt: z.iso.datetime(),
});
type Event = z.infer<typeof schema>;
export type AuthoringExposure = Pick<Event, 'targetId' | 'kind'>;
const acknowledgement = z.object({ activityId: z.string(), target: z.object({ id: z.string() }) });

export default class ClozeAuthoringActivity {
  constructor(private readonly owner: string) {}

  private get prefix() {
    return `cloze-authoring:${encodeURIComponent(this.owner)}:`;
  }

  enqueue(exposure: AuthoringExposure) {
    const event = schema.parse({
      ...exposure,
      id: ulid().toLowerCase(),
      occurredAt: new Date().toISOString(),
    });
    localStorage.setItem(this.prefix + event.id, JSON.stringify(event));
  }

  pending(): Event[] {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(this.prefix))
      .sort()
      .map((key) => {
        const event = schema.parse(JSON.parse(localStorage.getItem(key) ?? 'null'));
        if (key !== this.prefix + event.id) throw new Error('Stored exposure identity is damaged.');
        return event;
      });
  }

  static async send(event: Event) {
    const result = acknowledgement.parse(
      await requestJson<unknown>(
        `/api/study/cloze-pilot/${encodeURIComponent(event.targetId)}/activities/${encodeURIComponent(event.id)}`,
        { method: 'POST', body: JSON.stringify({ kind: event.kind, occurredAt: event.occurredAt }) }
      )
    );
    if (result.activityId !== event.id || result.target.id !== event.targetId)
      throw new Error('The exposure acknowledgement did not match.');
  }

  acknowledge(event: Event) {
    localStorage.removeItem(this.prefix + event.id);
  }
}
