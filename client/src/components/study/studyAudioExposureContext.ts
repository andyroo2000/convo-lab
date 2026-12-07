import { createContext } from 'react';

/** Called synchronously before starting playback; prefetching never calls this hook. */
const StudyAudioExposureContext = createContext<((surface: 'prompt' | 'answer') => void) | null>(
  null
);

export default StudyAudioExposureContext;
