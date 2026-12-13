# Journal browser input

The three Journal writing surfaces share `JournalWritingField`. Device-keyboard mode
loads no conversion assets. Built-in mode attaches the existing inline editor to its
textarea; kana remains visible until a candidate is chosen or explicit conversion is
requested. Candidate clicks commit. Space, arrows, Shift+Left/Right, Escape, Enter,
undo, native composition, and confirmed-conversion learning use the playground engine.

## Runtime assets

Run `node tools/japanese-input/journal/package.mjs` before building the frontend image.
The helper downloads the `journal-keyboard-runtime-v2` GitHub release with `gh`, verifies
its SHA-256, and assembles current tracked adapters into
`client/public/japanese-input/v2` (generated, ignored by Git). CI uses `GH_TOKEN` with
read access to this repository. Forks must have access to that release or supply the
verified archive explicitly; a fork token alone cannot read the upstream private release. An already downloaded archive can be supplied through
`JOURNAL_KEYBOARD_ARCHIVE` for local/offline builds; the same checksum is enforced.

The binary bundle contains the existing AzooKey Swift/WASM dictionary engine,
Zenz-v3-small Q5_K_M model, WebGPU/WASM runtimes, WanaKana, and third-party notices.
The checksum pins the binaries from the previously evaluated browser runtime;
no model quantization or candidate-pool reduction is introduced here. The expanded
boundary candidate pool remains 160. Runtime licenses are served under
`/japanese-input/v2/licenses/` with model attribution in `licenses/THIRD-PARTY.md`.

The assets are roughly 194 MB uncompressed and fetched only after choosing built-in
input. They are excluded from service-worker precaching. The dictionary/model runtime
stores the model, dictionary manifest/data, and dictionary WASM in Cache Storage,
keyed by their versioned asset URLs. Repeat startup does not depend on those large
downloads remaining in the HTTP cache. Cache writes are optional and run alongside
loading; storage denial or quota exhaustion falls back to downloading. The model and
dictionary workers initialize together, with dictionary loading and WASM compilation
also overlapping. For people who selected built-in input, the signed-in app warms
these downloads in other workspaces without starting isolation-dependent workers.
Journal initializes the shared runtime immediately on arrival, before focusing an editor.
Input waits for initial preparation, but remains editable with the device keyboard during
recovery or failure. A worker crash gets one automatic restart; repeated failures offer
manual retry. Learned choices are shared across tabs in this browser profile. Workers broadcast committed
revisions and refresh between requests, retaining the neural model and current writing.
Every conversion also checks IndexedDB so missed notifications or resumed tabs catch up.
Writes use Web Locks where available plus the existing atomic revision check. On a race
with an older client, the worker reloads the latest engine snapshot and retries only the
current explicit choice, at most three times. Resets share the same serialization; a
later choice cannot restore unrelated cleared history. Storage failures reject that save
without disabling conversion. Previously displayed candidate queries are replayed as
needed after refresh so clicking a choice still receives normal engine validation. A first visit still
downloads the assets, and each new document still initializes its workers. Learning
remains local to this browser. Future incompatible binary releases must use a new release tag, checksum,
and URL version; source modules use a one-hour HTTP cache.

## Token byte transport

Runtime v2 adds `detokenize_bytes` to the neural bridge. Model tokens may end inside
UTF-8 characters, so their pieces cross JSON as arrays of unsigned bytes and return
to JavaScript as `Uint8Array`. Do not decode or replace incomplete pieces before
combining them: that can crash JSON serialization or corrupt candidate constraints.
The original string operation remains available for compatibility and regression checks.
The model weights, dictionary, and candidate scoring are unchanged.

Run `BASE_URL=http://127.0.0.1:5184 node --test tools/japanese-input/browser/test/journal-token-bytes.test.mjs`
against a packaged frontend to reproduce the old UTF-8 exception and verify exact
byte reconstruction with the real model. Repeat with `JOURNAL_COMPAT=jspi` and
`JOURNAL_COMPAT=async` to exercise both memory32 compatibility binaries in Chrome;
the test asserts which binary was downloaded. The deterministic adapter test is
`node --test tools/japanese-input/performance/webgpu/bytes.test.mjs`.

## Hosting and checks

Journal, Learn and settings documents and the keyboard workers need cross-origin
isolation. The static server and client share the list in
`client/src/config/keyboardDocumentPrefixes.json`. Crossing into or out of this
group loads a fresh document. Navigation within it stays client-side.
The static server sends COOP `same-origin` and COEP `require-corp`, and serves MJS
as JavaScript and WASM as `application/wasm`. Generated assets must not fall through
to SPA HTML. Vite supplies the same isolation headers in development.

Run the normal precheck and production frontend smoke checks. The real-model
Playwright scenarios are in `e2e/journal-keyboard.spec.ts`; use Chrome with WebGPU,
a prepared runtime, and a running frontend. The tests use fixture API responses
and the real conversion engine. They cover Learn chat, Journal editors, autosave, final saves,
settings, punctuation, section adjustments, full alternatives, undo, and deletion.
The component tests additionally cover preparation failure/retry and late async cleanup.

Cross-tab integration regression (real packaged engine, isolated test browser): after
`node tools/japanese-input/journal/package.mjs` and starting the frontend, run
`BASE_URL=http://127.0.0.1:5184 node --test tools/japanese-input/browser/test/journal-learning-sync.test.mjs`.
This checks live ranking, simultaneous choices, reload persistence, reset propagation,
and unchanged worker generation. The `journal-keyboard-learning.test.mjs` deployment
suite also covers missing notifications, unavailable locks, revision races, and storage failures.
