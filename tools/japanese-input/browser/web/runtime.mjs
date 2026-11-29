import { initializeWorker } from './worker-channel.mjs';
import { validateConversionRequest } from '/contract.mjs';
export class BrowserRuntime {
  state = 'loading';
  pending = new Map();
  counter = 0;
  generation = 0;
  startup = new Map();
  recovered = false;
  constructor() {
    this.preload();
  }
  async preload(recovering = false) {
    this.close();
    this.error = undefined;
    this.state = recovering ? 'recovering' : 'loading';
    if (!recovering) this.recovered = false;
    const generation = this.generation;
    try {
      if (!crossOriginIsolated)
        throw Error('This browser needs cross-origin isolation for the conversion workers.');
      const shared = new SharedArrayBuffer(65544);
      this.neural = new Worker('/browser/neural-worker.mjs', { type: 'module' });
      this.dictionary = new Worker('/browser/dictionary-worker.mjs', { type: 'module' });
      // Neither worker needs the other until conversion; accept input only after both are ready.
      await Promise.all([
        this.initialize(this.neural, shared),
        this.initialize(this.dictionary, shared),
      ]);
      if (generation === this.generation) this.state = 'ready';
    } catch (error) {
      if (generation !== this.generation) return;
      this.close();
      this.error = error.message;
      this.state = 'error';
      console.error(error);
    }
  }
  initialize(worker, buffer) {
    const generation = this.generation;
    const current = (callback) => (value) => {
      if (generation === this.generation) callback(value);
    };
    return initializeWorker(
      worker,
      buffer,
      {
        neural: current((request) => this.neural.postMessage(request)),
        result: current((result) => this.finish(result)),
        failure: current((error) => this.fail(error)),
      },
      this.startup
    );
  }
  finish(data) {
    const pending = this.pending.get(data.id);
    if (!pending) return;
    this.pending.delete(data.id);
    clearTimeout(pending.timer);
    const error = data.error || data.result?.error;
    if (error) {
      pending.reject(Error(error));
      if (data.error) this.fail(Error(error));
    } else pending.resolve(data.result);
  }
  convert(input) {
    return this.request(validateConversionRequest(input));
  }
  learn(selection) {
    return this.request({ ...selection, op: 'learn' });
  }
  resetLearning() {
    return this.request({ op: 'resetLearning' });
  }
  request(input) {
    if (this.state !== 'ready') return Promise.reject(Error(this.error || 'Model is not ready'));
    return new Promise((resolve, reject) => {
      const id = String(++this.counter);
      const timer = setTimeout(
        () => this.fail(Error('Conversion timed out; retry the model.')),
        65000
      );
      this.pending.set(id, { resolve, reject, timer });
      this.dictionary.postMessage({ ...input, id });
    });
  }
  fail(error) {
    // One automatic recovery per session; repeated failures remain visible and retryable.
    console.warn('Japanese input interrupted:', error);
    if (this.state === 'ready' && !this.recovered) {
      this.recovered = true;
      void this.preload(true);
      return;
    }
    this.close();
    this.error = error.message;
    this.state = 'error';
  }
  close() {
    this.generation++;
    for (const stop of this.startup.values()) stop(Error('Model restarted'));
    this.startup.clear();
    this.neural?.terminate();
    this.dictionary?.terminate();
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(Error('Model restarted'));
    }
    this.pending.clear();
  }
}
