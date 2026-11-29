import { useState } from 'react';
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
        <button type="button" className="practice-secondary" onClick={workflow.retry}>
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
  const [id, setId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const open = async () => {
    setBusy(true);
    setError(undefined);
    try {
      setId((await preparePractice(entryId, analysisId)).id);
    } catch {
      setError('Practice could not be opened. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="journal-practice practice-invitation" aria-label="Practice from this entry">
      <PracticeBubble portraits={{ tutor: tutor && tutorAvatar(tutor) }}>
        <p className="practice-speech">Would you like to work on a few points from this entry?</p>
        {!id && (
          <button
            type="button"
            className="practice-primary"
            disabled={busy}
            onClick={() => {
              open().catch(() => undefined);
            }}
          >
            {busy ? 'Opening…' : 'Choose practice topics'}
          </button>
        )}
      </PracticeBubble>
      {error && <p role="alert">{error}</p>}
      {id && <Selection ownerId={ownerId} id={id} entryId={entryId} />}
    </section>
  );
};
export default PracticeInvitation;
