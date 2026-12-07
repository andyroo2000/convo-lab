# Rotating cloze online pilot

Route: `/app/study/cloze-pilot` (existing study authentication and feature boundary). This is an internal, opt-in web surface with server-backed attempts. Configure fresh test cards using the companion Learning OS `study:cloze-pilot` command and `CLOZE_PILOT_ENABLED` flag; see `learning-os/docs/rotating-cloze-pilot.md` for the definition and operational limits.

The same StudyCardFace renders frozen context text, masked furigana and answer audio. Space reveals; 1–4 grades. The existing overflow menu has an optional context-report action and can omit actions unsupported by the pilot. Reporting skips grading and disables only that context. The pilot uses Bury until tomorrow, explicitly distinguished from the ordinary session-only Bury action.

The server selects contexts and enforces sibling separation and retry identity. The client does not calculate intervals, generate audio during review, cache attempts offline, or automatically retire recognition. Ambiguous network failures retain the same attempt/action. Reload target reconciles stale state. Navigating away prevents a completed grade from starting a new unseen attempt.

Later slices are tracked in beads:

- `convo-lab-muli`: context editor, per-context furigana/TTS and existing-card import preview.
- `convo-lab-qmw9`: native UI, offline reconciliation and exposure outside pilot review.
- `convo-lab-9nfq`: evidence gates, general queue integration and reversible recognition retirement.

Validation: focused review/menu tests, TypeScript, targeted ESLint/Prettier, production build, and browser rendering at desktop/mobile widths with API fixtures. The backend suite separately exercises real persistence, scheduling, ownership, rollback and PostgreSQL concurrency.
