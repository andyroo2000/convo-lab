# Rotating cloze in web lessons

The shared lesson and cohort endpoints now advertise rotating-cloze support, as
do pile counts. The chosen pile or cohort is passed to first-lesson authorization.

Teaching begins an initial-learning attempt and reveals its frozen context before
the learner can move forward. The quiz resumes that attempt and hides the answer
locally until requested. Teaching and quiz therefore share one sentence, furigana,
audio and schedule. A failed reveal keeps navigation blocked and retryable.

Audio playback uses the same durable exposure receipts as reviews. Prefetching
does not expose the word. The initial grade changes its schedule once but does
not supply independent production evidence for unlocking or retirement.

Completing, reporting, burying or skipping a rotating family preserves the other
cards in the selected lesson batch. An initial Again still schedules relearning
through the normal review queue. It also moves that card to the end of the
lesson for practice with the same example. Further misses repeat in the batch
until the learner rates the card Hard, Good or Easy, or explicitly removes it.
These practice attempts leave the initial grade and schedule intact. Finishing
the batch shows the lesson completion screen without adding due reviews.

The existing report action remains in the quiz overflow menu. Reading cards
remain optional and follow each family's policy. No feature flag is introduced.
