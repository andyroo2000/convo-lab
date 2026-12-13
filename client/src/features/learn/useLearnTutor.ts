import { useQuery } from '@tanstack/react-query';
import { getTutorPreferences } from '../journal/journalTutor';

export function useLearnPortraits(ownerId: string) {
  const { data } = useQuery({
    queryKey: ['journal-tutor', ownerId],
    queryFn: getTutorPreferences,
    // Journal can update the account narrator when it generates new audio.
    refetchOnMount: 'always',
    retry: false,
  });
  const preferences = data?.data;
  const tutor = preferences?.tutors.find(
    (candidate) => candidate.id === (preferences.selectedId ?? 'hana')
  );
  return { tutor, narrator: preferences?.narratorAvatarUrl };
}

export default function useLearnTutor(ownerId: string) {
  return useLearnPortraits(ownerId).tutor;
}
