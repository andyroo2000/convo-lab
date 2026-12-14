import type { StudySessionGrade } from '../components/study/studySessionWrapUpModel';

import { hasBlockingShortcutState, isInteractiveShortcutTarget } from './keyboardShortcuts';

const grades = new Map<string, StudySessionGrade>([
  ['1', 'again'],
  ['2', 'hard'],
  ['3', 'good'],
  ['4', 'easy'],
]);

export function isReviewInputBlocked(event: KeyboardEvent) {
  if (event.defaultPrevented) return true;
  if (event.isComposing || event.keyCode === 229) return true;
  const { target } = event;
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    Boolean(
      target.closest(
        'input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"]), [data-study-action-menu]'
      )
    )
  );
}

export function isReviewSpace(event: KeyboardEvent) {
  if (event.code !== 'Space' && event.key !== ' ') return false;
  if (hasBlockingShortcutState(event)) return false;
  // A prompt replay leaves the speaker focused. Space still reveals, Enter replays.
  const { target } = event;
  if (target instanceof HTMLElement && target.closest('button[data-study-prompt-audio]'))
    return true;
  return !isInteractiveShortcutTarget(target);
}

export function getKeyboardGrade(event: KeyboardEvent) {
  if (hasBlockingShortcutState(event)) return undefined;
  const { target } = event;
  // A replay click can leave focus on the player. Only rating keys bypass its native controls.
  if (target instanceof HTMLElement && isInteractiveShortcutTarget(target)) {
    if (!target.closest('audio, button[data-playing], button[data-grade]')) return undefined;
  }
  return grades.get(event.key) ?? grades.get(event.code.replace(/^(?:Digit|Numpad)/, ''));
}
