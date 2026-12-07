# Authoring exposure

Playing context or source-card audio in the web context editor saves an
account-bound receipt synchronously before playback. Every deliberate replay has
its own identity and actual timestamp; media prefetch does not create exposure.
Revealing an answer or viewing source search results also records preview exposure.

Receipts survive reload and lost responses, and retry the original timestamp.
The same review queue flushes authoring and review audio before beginning or
grading a rotating review. A failed upload blocks that transition until retry.
An acknowledgement must match both the event and target before local removal.
Account changes leave old-account receipts intact. Storage errors prevent the
exposure from being presented. The API reconciles late exposure against reviews.

Initial conversion previews use their separate atomic conversion receipt because
the new target does not exist before apply.
