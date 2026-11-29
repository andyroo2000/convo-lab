import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { afterEach } from 'node:test';
afterEach(() => {
  delete globalThis.Worker;
  delete globalThis.crossOriginIsolated;
});

const runtime = new URL('../../tools/japanese-input/browser/web/runtime.mjs', import.meta.url);
const source = (await readFile(runtime, 'utf8'))
  .replace("'./worker-channel.mjs'", JSON.stringify(new URL('./worker-channel.mjs', runtime).href))
  .replace("'/contract.mjs'", JSON.stringify(new URL('../../contract.mjs', runtime).href));
const { BrowserRuntime } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

class WorkerStub {
  static workers = [];
  constructor(url) {
    this.url = url;
    WorkerStub.workers.push(this);
  }
  postMessage(message) {
    this.message = message;
  }
  terminate() {
    this.terminated = true;
  }
  ready() {
    this.onmessage({ data: { ready: true } });
  }
}
function setup(t) {
  WorkerStub.workers = [];
  globalThis.Worker = WorkerStub;
  globalThis.crossOriginIsolated = true;
  const model = new BrowserRuntime();
  t.after(() => model.close());
  return model;
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('model and dictionary start together but typing waits for both', async (t) => {
  const model = setup(t);
  assert.equal(WorkerStub.workers.length, 2);
  const [neural, dictionary] = WorkerStub.workers;
  assert.equal(neural.message.op, 'init');
  assert.equal(dictionary.message.buffer, neural.message.buffer);
  dictionary.ready();
  await settle();
  assert.equal(model.state, 'loading');
  await assert.rejects(model.request({}), /not ready/);
  neural.ready();
  await settle();
  assert.equal(model.state, 'ready');
});

test('a failure stops both workers and late readiness cannot enable typing', async (t) => {
  t.mock.method(console, 'error', () => {});
  const model = setup(t);
  const [neural, dictionary] = WorkerStub.workers;
  dictionary.onmessage({ data: { error: 'Dictionary unavailable' } });
  await settle();
  assert.equal(model.state, 'error');
  assert.equal(model.error, 'Dictionary unavailable');
  assert.ok(neural.terminated && dictionary.terminated);
  neural.ready();
  await settle();
  assert.equal(model.state, 'error');
});

test('restarting during parallel initialization ignores the old workers', async (t) => {
  const model = setup(t);
  const old = [...WorkerStub.workers];
  const restarted = model.preload();
  old.forEach((worker) => worker.ready());
  await settle();
  assert.equal(model.state, 'loading');
  assert.ok(old.every((worker) => worker.terminated));
  WorkerStub.workers.slice(2).forEach((worker) => worker.ready());
  await restarted;
  assert.equal(model.state, 'ready');
});

async function readyRuntime(t) {
  t.mock.method(console, 'warn', () => {});
  const model = setup(t);
  WorkerStub.workers.forEach((worker) => worker.ready());
  await settle();
  return model;
}

test('learning persistence errors reject the save without disabling conversion', async (t) => {
  const model = await readyRuntime(t);
  const dictionary = WorkerStub.workers[1];
  const save = model.learn({ reading: 'あめ', text: '雨' });
  const rejected = assert.rejects(save, /Learning changed in another tab/);
  dictionary.onmessage({ data: { id: dictionary.message.id, result: { error: 'Learning changed in another tab' } } });
  await rejected;
  assert.equal(model.state, 'ready');
  const next = model.convert({ reading: 'あめ' });
  dictionary.onmessage({ data: { id: dictionary.message.id, result: { candidates: [{ text: '雨' }] } } });
  assert.equal((await next).candidates[0].text, '雨');
  assert.equal(WorkerStub.workers.length, 2);
});

test('recovers a stopped worker once, ignores late old-worker failures, and allows explicit retry', async (t) => {
  const model = await readyRuntime(t);
  const old = [...WorkerStub.workers];
  const pending = model.convert({ reading: 'あめ' });
  const rejected = assert.rejects(pending, /restarted/);
  old[0].onerror({ message: 'GPU device lost' });
  await rejected;
  assert.equal(model.state, 'recovering');
  assert.equal(WorkerStub.workers.length, 4);
  old[1].onerror({ message: 'Late failure' });
  assert.equal(model.state, 'recovering');
  WorkerStub.workers.slice(2).forEach((worker) => worker.ready());
  await settle();
  assert.equal(model.state, 'ready');
  WorkerStub.workers[3].onmessage({ data: { error: 'Worker interrupted again' } });
  assert.equal(model.state, 'error');
  assert.equal(WorkerStub.workers.length, 4);
  const retry = model.preload();
  WorkerStub.workers.slice(4).forEach((worker) => worker.ready());
  await retry;
  assert.equal(model.state, 'ready');
  assert.equal(model.error, undefined);
});

test('a conversion exception starts recovery instead of permanently locking the runtime', async (t) => {
  const model = await readyRuntime(t);
  const dictionary = WorkerStub.workers[1];
  const pending = model.convert({ reading: 'あめ' });
  const rejected = assert.rejects(pending, /Neural model timed out/);
  dictionary.onmessage({ data: { id: dictionary.message.id, error: 'Neural model timed out' } });
  await rejected;
  assert.equal(model.state, 'recovering');
  WorkerStub.workers.slice(2).forEach((worker) => worker.ready());
  await settle();
  assert.equal(model.state, 'ready');
});
