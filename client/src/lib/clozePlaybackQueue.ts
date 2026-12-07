import { ulid } from 'ulid';
import { recordClozePlayback, type ClozePlayback } from './clozePlaybackApi';
import {
  acknowledgeClozePlayback,
  enqueueClozePlayback,
  pendingClozePlaybacks,
} from './clozePlaybackStorage';

type Operation = { owner: string; generation: number };
type Playback = Pick<ClozePlayback, 'targetId' | 'attemptId' | 'surface'>;

export default class ClozePlaybackQueue {
  private owner: string | null = null;

  private generation = 0;

  private active = true;

  private inFlight: { generation: number; promise: Promise<void> } | null = null;

  setOwner(owner: string | null) {
    if (this.owner === owner) return;
    this.owner = owner;
    this.generation += 1;
  }

  activate() {
    this.active = true;
  }

  deactivate() {
    this.active = false;
    this.generation += 1;
  }

  enqueue(owner: string | null, playback: Playback) {
    const operation = this.operation(owner);
    enqueueClozePlayback(operation.owner, {
      ...playback,
      id: ulid().toLowerCase(),
      playedAt: new Date().toISOString(),
    });
  }

  async flush(owner: string | null) {
    const operation = this.operation(owner);
    if (this.inFlight?.generation === operation.generation) {
      await this.inFlight.promise;
      return;
    }
    const promise = this.drain(operation);
    this.inFlight = { generation: operation.generation, promise };
    try {
      await promise;
    } finally {
      if (this.inFlight?.promise === promise) this.inFlight = null;
    }
  }

  private async drain(operation: Operation): Promise<void> {
    this.ensureCurrent(operation);
    const [event] = pendingClozePlaybacks(operation.owner);
    if (!event) return;
    await recordClozePlayback(event);
    this.ensureCurrent(operation);
    acknowledgeClozePlayback(operation.owner, event);
    await this.drain(operation);
  }

  private operation(owner: string | null): Operation {
    if (!owner) throw new Error('Sign in before reviewing.');
    const operation = { owner, generation: this.generation };
    this.ensureCurrent(operation);
    return operation;
  }

  private ensureCurrent(operation: Operation) {
    if (!this.active) throw new Error('The study session closed.');
    if (operation.owner !== this.owner || operation.generation !== this.generation) {
      throw new Error('The study account changed.');
    }
  }
}
