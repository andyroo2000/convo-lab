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
