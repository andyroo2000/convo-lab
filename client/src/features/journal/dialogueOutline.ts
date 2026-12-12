import clsx from 'clsx';

type DialogueSurface = 'tutor' | 'learner' | 'teaching' | 'clarification';

function edgeClasses(surface: DialogueSurface) {
  // Keep the original accent stripes on the lesson and clarification panels.
  if (surface === 'teaching') {
    return 'border-y border-r border-y-[color:var(--dialogue-edge)] border-r-[color:var(--dialogue-edge)]';
  }
  if (surface === 'clarification') {
    return '!border-x-[color:var(--dialogue-edge)] !border-b-[color:var(--dialogue-edge)]';
  }
  return '!border-[color:var(--dialogue-edge)]';
}

export default function dialogueOutline(surface: DialogueSurface, tail = false) {
  return clsx(
    edgeClasses(surface),
    tail && 'before:!border-[color:var(--dialogue-edge)]',
    surface === 'tutor'
      ? '[--dialogue-edge:#b6cde5] [.dark_&]:[--dialogue-edge:#617f9b]'
      : '[--dialogue-edge:#adca9e] [.dark_&]:[--dialogue-edge:#739263]',
    tail && surface === 'learner' && 'focus-within:![--dialogue-edge:#8aa676]'
  );
}
