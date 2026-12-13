import { requestJson } from '../../lib/apiClient';

export interface JournalTutor {
  id: 'hana' | 'ren';
  name: string;
  gender: 'F' | 'M';
  avatar: string;
  avatarUrl?: string;
}
export const feedbackLabels = { gentle: 'Gentle', balanced: 'Balanced', thorough: 'Thorough' };
export type FeedbackLevel = keyof typeof feedbackLabels;
type TutorChange = { tutorId: JournalTutor['id'] } | { feedbackLevel: FeedbackLevel };
export interface TutorPreferences {
  selectedId: string | null;
  feedbackLevel?: FeedbackLevel;
  narratorAvatarUrl?: string;
  tutors: JournalTutor[];
}
export function feedbackForNewEntries(preferences: TutorPreferences): FeedbackLevel {
  return preferences.feedbackLevel ?? 'balanced';
}
export interface TutorQuestion {
  audio?: { status: string; error: string | null };
  id: string;
  text: string;
  reading: string;
  translation: string;
  tutor: JournalTutor | null;
}
export const tutorAvatar = (tutor: JournalTutor) => tutor.avatarUrl;
export const getTutorPreferences = () =>
  requestJson<{ data: TutorPreferences }>('/api/journal/tutor');
export const saveTutorPreference = (change: TutorChange) =>
  requestJson<{ data: TutorPreferences }>('/api/journal/tutor', {
    method: 'PUT',
    body: JSON.stringify(change),
  });
export const prepareTutorQuestion = (entryId: string, analysisId: string, replyId?: string) =>
  requestJson<{ data: TutorQuestion }>(
    `/api/journal/entries/${encodeURIComponent(entryId)}/question`,
    {
      method: 'POST',
      body: JSON.stringify({ analysisId, replyId: replyId ?? null }),
    }
  );
