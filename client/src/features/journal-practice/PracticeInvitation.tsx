import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import useLearnTutor from '../learn/useLearnTutor';
import { tutorAvatar } from '../journal/journalTutor';
import { preparePractice } from './practiceApi';
import PracticeBubble from './PracticeBubble';
import PracticePreparing from './PracticePreparing';
import './practice.css';

type Props = { ownerId: string; entryId: string; analysisId: string };

function usePreparedInvitation({ ownerId, entryId, analysisId }: Props) {
  const navigate = useNavigate();
  const [opened, setOpened] = useState(false);
  const client = useQueryClient();
  const queryKey = ['journal-practice-invitation', ownerId, entryId, analysisId];
  const preparation = useQuery({
    queryKey,
    queryFn: async () => (await preparePractice(entryId, analysisId)).id,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
  });
  const id = preparation.data;
  const open = () => {
    setOpened(true);
    // A tap can land between the warm-up failing and React rendering that failure.
    if (client.getQueryState(queryKey)?.status === 'error') {
      preparation.refetch({ cancelRefetch: false }).catch(() => undefined);
    }
  };
  useEffect(() => {
    if (!opened || !id) return;
    setOpened(false);
    navigate(`/app/journal/${entryId}/practice/${id}`);
  }, [opened, id, entryId, navigate]);
  const busy = opened && preparation.isFetching;
  return { busy, open, failed: opened && preparation.isError && !busy };
}

const Invitation = ({ ownerId, entryId, analysisId }: Props) => {
  const tutor = useLearnTutor(ownerId);
  const avatar = tutor && tutorAvatar(tutor);
  const { busy, open, failed } = usePreparedInvitation({ ownerId, entryId, analysisId });
  if (busy) return <PracticePreparing avatar={avatar} finding />;
  return (
    <>
      <PracticeBubble portraits={{ tutor: avatar }}>
        <p className="practice-speech">Would you like to work on a few points from this entry?</p>
        <button type="button" className="practice-primary" onClick={open}>
          Choose practice topics
        </button>
      </PracticeBubble>
      {failed && <p role="alert">Practice could not be opened. Please try again.</p>}
    </>
  );
};

const PracticeInvitation = ({ ownerId, entryId, analysisId }: Props) => (
  <section className="journal-practice practice-invitation" aria-label="Practice from this entry">
    <Invitation
      key={`${ownerId}:${entryId}:${analysisId}`}
      ownerId={ownerId}
      entryId={entryId}
      analysisId={analysisId}
    />
  </section>
);

export default PracticeInvitation;
