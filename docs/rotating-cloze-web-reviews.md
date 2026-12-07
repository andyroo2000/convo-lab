# Rotating contexts in web reviews

Normal review sessions advertise the frozen-attempt protocol and dispatch rotating cards using the canonical target and card IDs. The card's anchor presentation is never used for prompt display, answer-audio preparation, autoplay, or ordinary keyboard grading. Contexts retain their frozen text, readings, and audio through reveal and grade.

A terminal action returns to the shared queue after a fresh server selection. Committed grades contribute once to session results and the existing undo stack; practice, bury, report, and unavailable cards do not count as completed reviews. Failed refreshes retry the same attempt/action. Responses from an exited session cannot update the new session. Wrap-up practice explicitly opens a practice attempt.

This slice enables normal reviews and overview counts. Lessons, cohort/pile entry points, durable audio exposure, and native dispatch are separate rollout slices; existing learner cards are not converted here. Requires Learning OS PR #1253 for exact-card begin requests and shared queue capability support.
