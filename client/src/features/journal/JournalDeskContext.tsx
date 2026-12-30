import { createContext } from 'react';
import type { ReactNode, RefObject } from 'react';

const JournalDeskContext = createContext<{
  target: HTMLElement | null;
  contentsButton?: RefObject<HTMLButtonElement>;
  appearance?: ReactNode;
  textSize?: number;
  editingChanged?: (delta: number) => void;
}>({ target: null });

export default JournalDeskContext;
