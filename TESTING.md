# Testing ConvoLab

Run commands from the repository root after `npm ci`. The frontend uses Vitest, Testing Library, and jsdom. Unit tests use local fixtures and mocked API responses.

## Pick a check

| Goal                                               | Command                                                   |
| -------------------------------------------------- | --------------------------------------------------------- |
| Check types and lint both workspaces               | `npm run precheck`                                        |
| Run one component suite                            | `npm test --workspace=client -- --run ForgotPasswordPage` |
| Watch client tests while editing                   | `npm test --workspace=client`                             |
| Run all workspace, icon, and deployment tests once | `npm run test:run`                                        |
| Enforce client coverage thresholds                 | `npm run test:coverage --workspace=client`                |
| Check formatting                                   | `npm run format:check`                                    |
| Build the client and shared workspace              | `npm run build`                                           |

## Where to start

- [Journal](client/src/features/journal/__tests__) covers the writing and review experience.
- [Study activity](client/src/hooks/__tests__/useStudyActivity.test.tsx) and [weekly recap](client/src/hooks/__tests__/useWeeklyStudyRecap.test.tsx) exercise the API boundary.
- [Compatibility tests](client/src/lib/__tests__/learningOsCompatibilityContracts.test.ts) check shared responses against their declared types and checksums.
- [Playwright scenarios](e2e) cover browser behavior. Check [the browser configuration](playwright.config.ts) for server requirements before running `npm run test:e2e`. Use a local test environment.

## When a shared response changes

Learning OS publishes the [canonical fixtures](https://github.com/andyroo2000/learning-os/blob/main/docs/compatibility-wire-fixtures.md). Update the provider revision in the [sync script](scripts/sync-learning-os-contract-fixtures.mjs) and [provenance note](client/src/test/fixtures/learning-os/README.md), then run the following commands.

```sh
npm run contracts:sync-provider
npm run contracts:verify
npm run contracts:check-provider
npm test --workspace=client -- --run learningOsCompatibilityContracts useStudyActivity useWeeklyStudyRecap
```

The sync and provider checks require network access. Keep the generated JSON and checksums byte-for-byte identical to Learning OS. Coordinate the corresponding iOS update. The [daily comparison and pinned release checks](docs/release-compatibility-integration-train.md) serve different purposes.
