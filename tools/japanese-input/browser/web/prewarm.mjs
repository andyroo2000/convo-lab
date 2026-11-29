import { cachedAsset } from './asset-cache.mjs';

let preparing;
export function prepareAssets() {
  // Other workspaces are not isolated documents. Cache downloads there without
  // creating workers; Journal can reuse them after its required page navigation.
  preparing ??= Promise.all(
    [
      '/assets/model.gguf?adapter=2',
      '/assets/dictionary.json',
      '/assets/dictionary.bin',
      '/assets/engine.wasm',
    ].map(async (url) => {
      const response = await cachedAsset(url);
      // Drain the response without retaining another full copy of these large files.
      await response.body?.pipeTo(new WritableStream({ write() {} }));
    })
  ).catch((error) => {
    preparing = undefined;
    throw error;
  });
  return preparing;
}
