import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
afterEach(() => {
  delete globalThis.caches;
});
import { cachedAsset } from '../../tools/japanese-input/browser/web/asset-cache.mjs';

test('cached keyboard binaries reopen without a network request', async (t) => {
  const saved = new Response('dictionary bytes');
  t.mock.method(globalThis, 'fetch', () => assert.fail('Cached assets must not download again'));
  globalThis.caches = { open: async () => ({ match: async () => saved }) };
  assert.equal(await (await cachedAsset('/v1/dictionary.bin')).text(), 'dictionary bytes');
});

test('an optional cache write cannot delay consuming a downloaded asset', async (t) => {
  let finish;
  const persistence = new Promise((resolve) => {
    finish = resolve;
  });
  let written;
  globalThis.caches = {
    open: async () => ({
      match: async () => undefined,
      put: (url, response) => {
        written = { url, response };
        return persistence;
      },
    }),
  };
  t.mock.method(globalThis, 'fetch', async () => new Response('wasm bytes'));
  try {
    const response = await Promise.race([
      cachedAsset('/v1/engine.wasm'),
      new Promise((_, reject) => setTimeout(() => reject(Error('Cache blocked startup')), 500)),
    ]);
    assert.equal(await response.text(), 'wasm bytes');
    assert.equal(written.url, '/v1/engine.wasm');
    assert.equal(await written.response.text(), 'wasm bytes');
  } finally {
    finish();
  }
});

test('blocked storage and cache quota failures still allow conversion assets to load', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('model bytes'));
  globalThis.caches = {
    open: async () => {
      throw Error('Storage blocked');
    },
  };
  assert.equal(await (await cachedAsset('/v1/model.gguf')).text(), 'model bytes');
  globalThis.caches = {
    open: async () => ({
      match: async () => undefined,
      put: async () => {
        throw Error('Quota');
      },
    }),
  };
  assert.equal(await (await cachedAsset('/v1/model.gguf')).text(), 'model bytes');
});

test('failed downloads are never cached', async (t) => {
  globalThis.caches = {
    open: async () => ({
      match: async () => undefined,
      put: () => assert.fail('Do not cache errors'),
    }),
  };
  t.mock.method(globalThis, 'fetch', async () => new Response('missing', { status: 404 }));
  await assert.rejects(cachedAsset('/v1/missing.wasm'), /404/);
});
