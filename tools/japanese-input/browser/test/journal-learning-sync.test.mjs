// Run after packaging the Journal runtime and starting the frontend at BASE_URL.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
let browser, context, a, b;
const origin = process.env.BASE_URL ?? 'http://127.0.0.1:5184';
async function open() {
  const page = await context.newPage();
  await page.route('**/__learning-sync', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
      body: '<!doctype html><meta charset="utf-8"><textarea aria-label="Writing">書きかけ</textarea>',
    })
  );
  await page.goto(`${origin}/__learning-sync`);
  await page.evaluate(async () => {
    window.engine = (await import('/japanese-input/v1/journal/transport.mjs')).getRuntime();
  });
  await page.waitForFunction(() => window.engine.state === 'ready', null, { timeout: 120000 });
  return page;
}
const convert = (page, reading) =>
  page.evaluate(
    async (reading) =>
      (await window.engine.convert({ reading, expanded: true })).candidates.map((c) => c.text),
    reading
  );
const learn = (page, reading, text) =>
  page.evaluate((selection) => window.engine.learn(selection), {
    reading,
    text,
    start: 0,
    end: reading.length,
  });
const saved = (page) =>
  page.evaluate(async () => {
    const { loadLearning } = await import('/japanese-input/v1/browser/learning-storage.mjs');
    const snapshot = await loadLearning();
    const bytes = snapshot.files.find(([name]) => name === 'confirmed.json')?.[1];
    return bytes ? JSON.parse(new TextDecoder().decode(bytes)) : [];
  });
before(async () => {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu'] });
  context = await browser.newContext({ serviceWorkers: 'block' });
  a = await open();
  b = await open();
});
after(async () => {
  await browser?.close();
});

test('choices sync across tabs without restarting the model or disturbing writing', async () => {
  await a.evaluate(() => window.engine.resetLearning());
  const before = await convert(b, 'あめ');
  assert.ok(before.includes('飴'));
  await convert(a, 'あめ');
  assert.equal((await learn(a, 'あめ', '飴')).learned, true);
  assert.equal((await convert(b, 'あめ'))[0], '飴');
  assert.equal((await convert(b, 'あめがふる'))[0], '雨が降る');
  for (const page of [a, b]) {
    assert.equal(await page.evaluate(() => window.engine.generation), 1);
    assert.equal(await page.evaluate(() => window.engine.state), 'ready');
    assert.equal(await page.getByRole('textbox').inputValue(), '書きかけ');
  }
});

test('concurrent choices survive together, including a choice displayed before a remote update', async () => {
  await a.evaluate(() => window.engine.resetLearning());
  assert.ok((await convert(a, 'あめ')).includes('飴'));
  assert.ok((await convert(b, 'はし')).includes('橋'));
  const results = await Promise.all([learn(a, 'あめ', '飴'), learn(b, 'はし', '橋')]);
  assert.ok(results.every((result) => result.learned));
  const preferences = await saved(a);
  assert.ok(preferences.some((p) => p.reading === 'あめ' && p.text === '飴'));
  assert.ok(preferences.some((p) => p.reading === 'はし' && p.text === '橋'));
  assert.equal((await convert(a, 'はし'))[0], '橋');
  assert.equal((await convert(b, 'あめ'))[0], '飴');
  const fresh = await open();
  try {
    assert.equal((await convert(fresh, 'あめ'))[0], '飴');
    assert.equal((await convert(fresh, 'はし'))[0], '橋');
  } finally {
    await fresh.close();
  }
});

test('reset reaches existing tabs, and a later choice does not resurrect unrelated old history', async () => {
  await a.evaluate(() => window.engine.resetLearning());
  assert.notEqual((await convert(b, 'あめ'))[0], '飴');
  assert.deepEqual(await saved(b), []);
  assert.ok((await convert(b, 'はし')).includes('橋'));
  assert.equal((await learn(b, 'はし', '橋')).learned, true);
  const preferences = await saved(a);
  assert.equal(preferences.length, 1);
  assert.equal(preferences[0].reading, 'はし');
  assert.equal((await convert(a, 'はし'))[0], '橋');
});
