function learningChanged(request, result) {
  if (result.error) return false;
  return request.op === 'resetLearning' || result.learned === true;
}

// Coordinate opaque engine snapshots, never merge their binary files independently.
export class LearningSession {
  constructor(options) {
    Object.assign(this, options);
  }
  async sync() {
    const saved = await this.load().catch((error) => {
      throw Object.assign(Error(error.message), { code: 'LEARNING_STORAGE' });
    });
    if (saved.revision === this.revision) return;
    await this.replace(saved);
    this.revision = saved.revision;
  }
  async run(request) {
    if (['learn', 'resetLearning'].includes(request.op))
      return this.lock(() => this.mutate(request));
    // Read on every request as well as notifications: frozen tabs and older clients
    // can miss broadcasts. Storage availability must not disable existing conversion.
    try {
      await this.sync();
    } catch (error) {
      if (error.code !== 'LEARNING_STORAGE') throw error;
      console.warn('Could not refresh learned choices:', error);
    }
    return this.convert(request);
  }
  async mutate(request) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.sync();
      } catch (error) {
        if (error.code !== 'LEARNING_STORAGE') throw error;
        return { error: error.message };
      }
      const result = this.convert(request);
      if (!learningChanged(request, result)) return result;
      try {
        this.revision = await this.save(this.snapshot(), this.revision);
        this.notify(this.revision);
        return result;
      } catch (error) {
        // Discard uncommitted local mutations before replaying just this explicit choice.
        this.revision = -1;
        if (error.code !== 'LEARNING_CONFLICT' || attempt === 2)
          return { ...result, error: error.message };
      }
    }
  }
}

export async function withLearningLock(action) {
  if (!globalThis.navigator?.locks) return action();
  let entered = false;
  try {
    return await navigator.locks.request('convolab-japanese-learning', () => {
      entered = true;
      return action();
    });
  } catch (error) {
    if (entered) throw error;
    // Restricted browsers still have the IndexedDB revision check and bounded retries.
    return action();
  }
}
