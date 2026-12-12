import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import useLearnTutor from '../learn/useLearnTutor';
import { tutorAvatar } from '../journal/journalTutor';
import { preparePractice } from './practiceApi';
import usePracticeSession from './usePracticeSession';
import PracticeBubble from './PracticeBubble';
import PracticeTopics from './PracticeTopics';
import './practice.css';

const Selection = ({ ownerId, id, entryId }: { ownerId: string; id: string; entryId: string }) => {
  const workflow = usePracticeSession(ownerId, id);
  const navigate = useNavigate();
  const open = () => navigate(`/app/journal/${entryId}/practice/${id}`);
  const { session } = workflow;
  if (workflow.error || workflow.interrupted)
    return (
      <div role="alert">
        <p>
          {workflow.error ?? 'Sending was interrupted. Retry to continue with the same topics.'}
        </p>
        <button type="button" className="practice-secondary" onClick={() => workflow.retry()}>
          Retry
        </button>
      </div>
    );
  if (!session || session.busy) return <p role="status">Finding points to practice…</p>;
  if (session.state.phase !== 'topics')
    return (
      <button type="button" className="practice-primary" onClick={open}>
        Open practice
      </button>
    );
  return (
    <PracticeTopics
      topics={session.state.topics}
      busy={workflow.busy}
      onSelect={(topicIds) => {
        workflow
          .send('select', { topicIds })
          .then((result) => {
            if (result) open();
          })
          .catch(() => undefined);
      }}
    />
  );
};
function usePreparedInvitation(ownerId: string, entryId: string, analysisId: string) {
  const [openedAnalysis, setOpenedAnalysis] = useState<string>();
  const opened = openedAnalysis === analysisId;
  const preparation = useQuery({
    queryKey: ['journal-practice-invitation', ownerId, entryId, analysisId],
    queryFn: async () => (await preparePractice(entryId, analysisId)).id,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
  });
  const open = () => {
    setOpenedAnalysis(analysisId);
    if (preparation.isError) preparation.refetch().catch(() => undefined);
  };
  const id = opened ? preparation.data : undefined;
  const busy = opened && preparation.isFetching;
  return { id, busy, open, failed: opened && preparation.isError && !busy };
}

const PracticeInvitation = ({
  ownerId,
  entryId,
  analysisId,
}: {
  ownerId: string;
  entryId: string;
  analysisId: string;
}) => {
  const tutor = useLearnTutor(ownerId);
  const { id, busy, open, failed } = usePreparedInvitation(ownerId, entryId, analysisId);
  return (
    <section className="journal-practice practice-invitation" aria-label="Practice from this entry">
      <PracticeBubble portraits={{ tutor: tutor && tutorAvatar(tutor) }}>
        <p className="practice-speech">Would you like to work on a few points from this entry?</p>
        {!id && (
          <button type="button" className="practice-primary" disabled={busy} onClick={open}>
            {busy ? 'Opening…' : 'Choose practice topics'}
          </button>
        )}
      </PracticeBubble>
      {failed && <p role="alert">Practice could not be opened. Please try again.</p>}
      {id && <Selection ownerId={ownerId} id={id} entryId={entryId} />}
    </section>
  );
};
export default PracticeInvitation;
