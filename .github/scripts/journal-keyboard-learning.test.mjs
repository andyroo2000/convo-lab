import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LearningSession,
  withLearningLock,
} from '../../tools/japanese-input/browser/web/learning-session.mjs';
import { LearningQueries } from '../../tools/japanese-input/browser/web/learning-queries.mjs';

function storage() {
  let saved = { revision: 0, files: [] };
  return {
    load: async () => structuredClone(saved),
    save: async (files, expected) => {
      if (expected !== saved.revision)
        throw Object.assign(Error('conflict'), { code: 'LEARNING_CONFLICT' });
      saved = { files: structuredClone(files), revision: saved.revision + 1 };
      return saved.revision;
    },
  };
}
function session(store, lock = (work) => work()) {
  let words = new Map();
  const notified = [];
  const model = new LearningSession({
    revision: 0,
    ...store,
    lock,
    replace: async (saved) => {
      words = new Map(saved.files);
    },
    snapshot: () => [...words],
    notify: (revision) => notified.push(revision),
    convert: (request) => {
      if (request.op === 'resetLearning') {
        words.clear();
        return { reset: true };
      }
      if (request.op === 'learn') {
        words.set(request.reading, request.text);
        return { learned: true };
      }
      return { text: words.get(request.reading) };
    },
  });
  return { model, notified };
}
const choose = (reading, text) => ({ op: 'learn', reading, text });

test('other tabs see learned choices on their next conversion without notifications or restart', async () => {
  const store = storage();
  const a = session(store),
    b = session(store);
  await a.model.run(choose('あめ', '飴'));
  assert.equal((await b.model.run({ reading: 'あめ' })).text, '飴');
  await b.model.run(choose('はし', '橋'));
  assert.equal((await a.model.run({ reading: 'はし' })).text, '橋');
  assert.deepEqual((await store.load()).files, [
    ['あめ', '飴'],
    ['はし', '橋'],
  ]);
});

test('simultaneous choices rebase only their own mutation after a storage revision race', async () => {
  const store = storage();
  const a = session(store),
    b = session(store);
  const results = await Promise.all([
    a.model.run(choose('あめ', '飴')),
    b.model.run(choose('はし', '橋')),
  ]);
  assert.ok(results.every((result) => result.learned && !result.error));
  assert.deepEqual(
    (await store.load()).files.sort(),
    [
      ['あめ', '飴'],
      ['はし', '橋'],
    ].sort()
  );
  assert.equal((await store.load()).revision, 2);
});

test('a reset propagates, and a stale tab cannot resurrect unrelated cleared history', async () => {
  const store = storage();
  const a = session(store),
    b = session(store);
  await a.model.run(choose('あめ', '飴'));
  await a.model.run(choose('はし', '橋'));
  await b.model.sync();
  await a.model.run({ op: 'resetLearning' });
  assert.equal((await b.model.run({ reading: 'あめ' })).text, undefined);
  await b.model.run(choose('かみ', '紙'));
  assert.deepEqual((await store.load()).files, [['かみ', '紙']]);
});

test('storage failures do not broadcast success or replay uncommitted mutations into later saves', async () => {
  const store = storage();
  let denied = true;
  const a = session({
    ...store,
    save: (...args) => {
      if (denied) throw Error('quota');
      return store.save(...args);
    },
  });
  assert.match((await a.model.run(choose('あめ', '飴'))).error, /quota/);
  assert.deepEqual(a.notified, []);
  denied = false;
  await a.model.run(choose('はし', '橋'));
  assert.deepEqual((await store.load()).files, [['はし', '橋']]);
});

test('persistent legacy-writer contention stops after three attempts without disabling conversion', async () => {
  const store = storage();
  let attempts = 0;
  const a = session({
    ...store,
    save: async () => {
      attempts++;
      throw Object.assign(Error('conflict'), { code: 'LEARNING_CONFLICT' });
    },
  });
  assert.match((await a.model.run(choose('あめ', '飴'))).error, /conflict/);
  assert.equal(attempts, 3);
  assert.equal((await a.model.run({ reading: 'あめ' })).text, undefined);
});

test('Web Locks serialize cross-tab writes, with CAS fallback when locking is denied', async (t) => {
  let tail = Promise.resolve();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let locks = {
    request: (_name, action) => {
      const next = tail.then(action);
      tail = next.catch(() => {});
      return next;
    },
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, get: () => ({ locks }) });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  });
  const store = storage();
  const a = session(store, withLearningLock),
    b = session(store, withLearningLock);
  await Promise.all([a.model.run(choose('あめ', '飴')), b.model.run(choose('はし', '橋'))]);
  assert.equal((await store.load()).revision, 2);
  locks = {
    request: async () => {
      throw Error('denied');
    },
  };
  assert.equal(await withLearningLock(async () => 'fallback'), 'fallback');
  locks = { request: (_name, action) => action() };
  let calls = 0;
  await assert.rejects(
    withLearningLock(() => {
      calls++;
      throw Error('engine stopped');
    }),
    /engine stopped/
  );
  assert.equal(calls, 1);
});

test('refresh restores only previously offered queries before learning and retains their boundaries', () => {
  const queries = new LearningQueries();
  const calls = [];
  const convert = (request) => {
    calls.push(request);
    return {};
  };
  const original = { reading: 'あめを', expanded: true, boundaries: [2] };
  queries.run(original, convert);
  queries.refreshed();
  queries.run(choose('あめを', '雨'), convert);
  assert.deepEqual(calls, [original, original, choose('あめを', '雨')]);
  queries.run(choose('はし', '橋'), convert);
  assert.deepEqual(calls.at(-1), choose('はし', '橋'));
  assert.equal(calls.filter((r) => r.reading === 'はし').length, 1);
});

test('query history remains bounded and reset clears stale candidate eligibility', () => {
  const queries = new LearningQueries();
  for (let i = 0; i < 20; i++) queries.run({ reading: String(i) }, () => ({}));
  assert.equal(queries.readings.size, 8);
  for (let i = 0; i < 20; i++) queries.run({ reading: 'あめ', expanded: true }, () => ({}));
  assert.equal(queries.readings.get('あめ').length, 2);
  queries.run({ op: 'resetLearning' }, () => ({ reset: true }));
  assert.equal(queries.readings.size, 0);
});

test('storage read failure leaves conversion usable, but an engine reload failure reaches worker recovery', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const unavailable = session({
    load: async () => {
      throw Error('blocked storage');
    },
  });
  assert.deepEqual(await unavailable.model.run({ reading: 'あめ' }), { text: undefined });
  assert.match((await unavailable.model.run(choose('あめ', '飴'))).error, /blocked storage/);
  const store = storage();
  const a = session(store),
    b = session(store);
  await a.model.run(choose('あめ', '飴'));
  b.model.replace = async () => {
    throw Error('engine reload failed');
  };
  await assert.rejects(b.model.run({ reading: 'あめ' }), /engine reload failed/);
});
