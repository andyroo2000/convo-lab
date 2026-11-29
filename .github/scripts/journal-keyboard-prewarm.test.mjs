import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';

const saved = new Map();
afterEach(() => {
  delete globalThis.caches;
});
async function setup(t) {
  saved.clear();
  globalThis.caches = {
    open: async () => ({
      match: async (url) => saved.get(url)?.clone(),
      put: async (url, response) => { saved.set(url, response); },
    }),
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('asset bytes'));
  const { prepareAssets } = await import(`../../tools/japanese-input/browser/web/prewarm.mjs?test=${encodeURIComponent(t.name)}`);
  return { fetch, prepareAssets };
}

test('background preparation shares one download and fills the same versioned cache as Journal', async (t) => {
  const { fetch, prepareAssets } = await setup(t);
  const first = prepareAssets();
  assert.equal(prepareAssets(), first);
  await first;
  assert.equal(fetch.mock.callCount(), 4);
  assert.deepEqual([...saved.keys()].sort(), [
    '/assets/dictionary.bin', '/assets/dictionary.json', '/assets/engine.wasm', '/assets/model.gguf?adapter=2',
  ]);
  for (const response of saved.values()) assert.equal(await response.clone().text(), 'asset bytes');
});

test('a fresh page reuses assets warmed by the previous workspace without downloading', async (t) => {
  const { fetch, prepareAssets } = await setup(t);
  await prepareAssets();
  const next = await import('../../tools/japanese-input/browser/web/prewarm.mjs?cached-page');
  await next.prepareAssets();
  assert.equal(fetch.mock.callCount(), 4);
});

test('failed background downloads can be retried and do not poison saved assets', async (t) => {
  const { fetch, prepareAssets } = await setup(t);
  fetch.mock.mockImplementationOnce(async () => new Response('offline', { status: 503 }));
  await assert.rejects(prepareAssets(), /503/);
  await prepareAssets();
  assert.equal(saved.size, 4);
});
