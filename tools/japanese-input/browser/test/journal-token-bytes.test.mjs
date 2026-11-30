// Run against the packaged frontend with BASE_URL set; uses the real model and Wasm bridge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

async function forceCompatibility(page) {
  if (process.env.JOURNAL_COMPAT) {
    await page.addInitScript((mode) => {
      const validate = WebAssembly.validate;
      WebAssembly.validate = (bytes) => {
        // Force the same memory32 fallback selected by Safari.
        if (bytes.length === 13 && bytes[11] === 4) return false;
        return validate(bytes);
      };
      Object.defineProperty(navigator, 'gpu', { value: undefined });
      if (mode === 'async') Object.defineProperty(WebAssembly, 'Suspending', { value: undefined });
    }, process.env.JOURNAL_COMPAT);
  }
}

async function checkTokenBytes() {
  const { NeuralModel } = await import('/japanese-input/v2/browser/neural-model.mjs');
  const model = new NeuralModel();
  await model.load();
  const text = 'テストとコンピューター。週末に日本語のカタカナを勉強しました。';
  const tokens = await model.tokenize(text);
  let partial = 0;

  for (const token of [...new Set([...tokens, ...Array.from({ length: 512 }, (_, id) => id)])]) {
    const piece = await model.model.detokenize([token]);

    try {
      new TextDecoder('utf-8', { fatal: true }).decode(piece);
    } catch {
      partial++;
      // The old bridge provides an exact reproduction of the production crash.
      try {
        await model.call({ op: 'detokenize', tokens: [token] });
        throw Error('Expected the legacy JSON string bridge to reject this fragment');
      } catch (error) {
        if (!error.message.includes('type_error.316')) throw error;
      }
    }
  }
  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(
    await model.model.detokenize(tokens)
  );
  return { text, decoded, partial, empty: [...(await model.model.detokenize([]))] };
}

test('Japanese token fragments stay byte-exact and no longer crash the conversion engine', async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu'] });
  try {
    const page = await browser.newPage();
    const assets = [];
    page.on('request', (request) => assets.push(new URL(request.url()).pathname));
    await forceCompatibility(page);
    const origin = process.env.BASE_URL ?? 'http://127.0.0.1:5184';
    await page.route('**/__token-bytes', (route) =>
      route.fulfill({
        contentType: 'text/html',
        headers: {
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        },
        body: '<!doctype html><title>Journal token regression</title>',
      })
    );
    await page.goto(`${origin}/__token-bytes`);
    const result = await page.evaluate(checkTokenBytes);
    assert.ok(result.partial > 0, 'The corpus must exercise incomplete UTF-8 tokens');
    assert.equal(result.decoded, result.text);
    assert.deepEqual(result.empty, []);
    const runtime = { jspi: 'compat-jspi', async: 'compat' }[process.env.JOURNAL_COMPAT] ?? 'wasm';
    assert.ok(assets.includes(`/japanese-input/v2/vendor/gpu/${runtime}/wllama.wasm`));
  } finally {
    await browser.close();
  }
});
