import { useContext } from 'react';
import { StudyReplayMount } from './studyReplayContext';

export default function useClozeQuizLayout() {
  const mount = useContext(StudyReplayMount);
  return mount
    ? ({
        face: 'mobile-focus',
        tray: 'study-washi-grade-tray fixed inset-x-0 bottom-0 z-[70]',
        reveal: 'study-session-reveal',
        container:
          'study-washi-scroll study-focus-scroll relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden',
      } as const)
    : ({
        face: 'default',
        tray: undefined,
        reveal: 'app-button-primary',
        container: 'space-y-4',
      } as const);
}
