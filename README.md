# ConvoLab

I built ConvoLab to help me learn Japanese. It started with conversations I could listen to on repeat. Now I use it to write about my day, work through corrections, and turn things I hear into listening exercises.

**[Explore Journal and request beta access](https://convo-lab.com/)** · **[Try five Japanese practice tools without an account](https://convo-lab.com/tools)**

[![Journal explaining a Japanese particle correction](client/public/journal-landing/particle.jpg)](https://convo-lab.com/)

## Writing and studying

In **Journal**, I can write a draft and get feedback on individual sentences. When the meaning is ambiguous, the tutor asks what I meant before suggesting a correction. I can listen to the finished entry, shadow the narration, and use WaniKani progress to show readings for unfamiliar kanji.

The public tools cover [dates](https://convo-lab.com/tools/japanese-date), [time](https://convo-lab.com/tools/japanese-time), [large numbers](https://convo-lab.com/tools/japanese-money), [counters](https://convo-lab.com/tools/japanese-counters), and [verb conjugation](https://convo-lab.com/tools/japanese-verbs). Journal is in beta. Access to other features, including study cards, audio lessons, readings, and activity tracking, depends on the account.

| [Review a study card](docs/screenshots/pr-active-study-ios-parity/desktop-review-answer.png)              | [Explore the card library](docs/screenshots/pr-card-library-ios-parity/desktop-all-cards-list.png) |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| ![Review with the answer revealed](docs/screenshots/pr-active-study-ios-parity/desktop-review-answer.png) | ![Study card library](docs/screenshots/pr-card-library-ios-parity/desktop-all-cards-list.png)      |

## How the pieces fit together

This repository contains the React and TypeScript web app. It also gives me a place to experiment with coding agents, from building [Japanese input tools](tools/japanese-input) to checking that clients still agree on the shape of an API response.

```mermaid
flowchart LR
  Web["Web app · React + Vite"] --> API["Learning OS · Laravel"]
  Mobile["iOS and Android"] --> API
  Extension["Chrome extension"] --> API
  API --> DB[(PostgreSQL)]
  API --> Queue["Background jobs"]
  Queue --> Media["Audio and media storage"]
  Queue --> AI["Language and speech services"]
```

- [Learning OS](https://github.com/andyroo2000/learning-os) handles accounts, scheduling, sync, and generation. The web and iOS clients check their decoders against [shared API examples](client/src/test/fixtures/learning-os/README.md).
- [iOS](https://github.com/andyroo2000/convo-lab-ios) and [Android](https://github.com/andyroo2000/convo-lab-android) let me keep writing on my phone. Available features differ by platform.
- The [Chrome extension](https://github.com/andyroo2000/convo-lab-wanikani-chrome) tracks focused study on WaniKani and Satori Reader. It also lets me trim dialogue from a video into a listening card.

## Run the web client

Use Node.js 24 and npm 11 to match Learning OS. The web workspace accepts Node.js 20.19.x through 20.x or 22.12+ and npm 10+. Install from the repository root.

```sh
npm ci
LEARNING_OS_API_URL=http://127.0.0.1:8000 npm run dev
```

Start the [Learning OS API](https://github.com/andyroo2000/learning-os#setup) separately. Vite serves the client on [localhost:5173](http://localhost:5173) when that port is free. Without the override it proxies API requests to port 8080. A local account and configured providers are needed for authenticated generation features.

See the [architecture](docs/ARCHITECTURE.md), [identity and routing guide](SETUP_GUIDE.md), and [testing guide](TESTING.md).

## Source availability

The source is public for inspection. New original work is reserved. Earlier grants and third-party licenses remain in effect. See the [source notice](LICENSE).
