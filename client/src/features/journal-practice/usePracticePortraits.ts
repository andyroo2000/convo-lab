import useLearnTutor from '../learn/useLearnTutor';
import { tutorAvatar } from '../journal/journalTutor';
import useJournalVoice from '../journal/useJournalVoice';
import type { PracticeSession } from './types';

export default function usePracticePortraits(ownerId: string, session: PracticeSession) {
  const tutor = useLearnTutor(ownerId);
  const voices = useJournalVoice({
    ownerId,
    entryId: session.entryId,
    analysisId: session.analysisId,
    expectedReplyRevision: session.replyRevision,
  });
  return {
    tutor: tutor && tutorAvatar(tutor),
    narrator: voices.voices.find((voice) => voice.id === voices.voiceId)?.avatarUrl,
  };
}
