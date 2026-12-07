# Converting existing cards

Open Study → Rotating cloze → Convert existing cards. Search and select all cards for one word/reading/sense, including complete legacy learning paths. Choose the cloze card whose production schedule should survive. Other selected cloze cards become rotating contexts and their duplicate production schedules retire. Recognition cards default to protected comprehension; listening, meaning, and optional targeted reading are explicit choices.

Each source cloze needs exactly one blank, a known content revision, full reading, translation, and complete-sentence audio. Confirm that all cards share the same meaning and that their audio matches. Preview shows retained scheduling and context content before conversion. History, manual suspension, source membership, and priority remain intact. Each context keeps its source attribution.

The browser persists immutable owner-scoped requests before network writes. A lost apply response is retried with the same conversion and preview IDs after reload. Known stale-card conflicts allow new choices; uncertain failures retain the request. Storage failure prevents submission. An explicit preview receipt records exposure atomically with conversion; conversions do not grant retrieval credit.

Desktop and 390px mobile layouts were visually checked using local API fixtures, with no page errors or horizontal overflow. API behavior has separate backend conversion, rollback, and PostgreSQL coverage. Beads sync currently fails with Git exit 128 in worktrees; only the task row is exported from the shared database.
