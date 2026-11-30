import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = (await readFile(new URL('./model.mjs', import.meta.url), 'utf8'))
  .replace("import { NeuralModel as Base } from '/browser/base-neural-model.mjs';", 'class Base {}')
  .replace("import { Wllama } from '/vendor/gpu/index.js';", 'class Wllama { setCompat() {} }')
  .replace("import { cachedAsset } from '/browser/asset-cache.mjs';", '')
  .replace(/import \{[\s\S]*?\} from '\/gpu\/config.mjs';/, '');
const { NeuralModel } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

test('partial Japanese token bytes cross the bridge without UTF-8 decoding or replacement', async () => {
  const model = new NeuralModel();
  const pieces = [[0xe3, 0x83], [0x86]];
  model.call = async ({ op, tokens }) => {
    assert.equal(op, 'detokenize_bytes');
    return JSON.parse(JSON.stringify(tokens.flatMap((id) => pieces[id])));
  };
  const prefix = await model.model.detokenize([0]);
  assert.deepEqual(prefix, Uint8Array.of(0xe3, 0x83));
  const suffix = await model.model.detokenize([1]);
  assert.deepEqual(suffix, Uint8Array.of(0x86));
  assert.equal(
    new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array([...prefix, ...suffix])),
    'テ'
  );
  assert.deepEqual(await model.model.detokenize([]), new Uint8Array());
});
