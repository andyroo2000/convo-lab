import { useState } from 'react';
import { Link } from 'react-router-dom';
import { readTypography, typographyStyle } from '../journal/journalTypography';
import PracticeDock from '../journal-practice/PracticeDock';
import '../journal-practice/practice.css';
import { DiscardAnswer } from '../journal-practice/PracticeDiscard';
import LearnStageNavigation from './LearnStageNavigation';
import useLearnAdvance from './useLearnAdvance';
import useLearnSession from './useLearnSession';
import useLearnStepFocus from './useLearnStepFocus';
import useLearnReply from './useLearnReply';
import { useLearnPortraits } from './useLearnTutor';
import LearnComposer from './LearnComposer';
import LearnLessonConversation from './LearnLessonConversation';
import { LearnSessionFeedback } from './LearnSessionControls';
import type { LearnLesson, LearnSession } from './types';

type Props = { ownerId: string; lesson: LearnLesson };
type Workflow = ReturnType<typeof useLearnSession>;
type ActiveProps = Props & { query: Workflow; session: LearnSession };

const ActiveLesson = ({ ownerId, lesson, query, session }: ActiveProps) => {
  const { tutor, narrator } = useLearnPortraits(ownerId);
  const [typography] = useState(readTypography);
  const flow = useLearnStepFocus(session, query);
  const prefix = `learn-draft:${ownerId}:${session.id}:`;
  const reply = useLearnReply(session, (action, text) => query.send({ action, text }));
  const busy = query.busy || flow.intro.busy || Boolean(reply.motion);
  const advance = useLearnAdvance(session, prefix, query.send, busy);
  return (
    <section
      className="journal-practice !pt-[calc(72px-2rem)] !pb-0"
      aria-label="Learning lesson"
      style={typographyStyle(typography)}
    >
      <LearnStageNavigation
        lesson={lesson}
        session={session}
        busy={busy}
        hasHistory={flow.steps.size > 1}
        onNavigate={advance.navigate}
      />
      {advance.discard && <DiscardAnswer action="workbook" {...advance.discard} />}
      <LearnLessonConversation
        session={session}
        lesson={lesson}
        tutor={tutor}
        narrator={narrator}
        flow={flow}
        reply={reply}
      />
      <div ref={reply.end} />
      <PracticeDock>
        <LearnSessionFeedback
          busy={query.busy}
          error={query.sendError}
          savingProgress={query.savingProgress}
          onReload={() => query.refetch()}
        />
        <LearnComposer
          key={`${advance.storageKey}:${advance.generation}`}
          fieldRef={advance.field}
          storageKey={advance.storageKey}
          busy={busy}
          sending={Boolean(reply.motion)}
          busyLabel={query.savingProgress ? 'Saving progress…' : undefined}
          onSend={reply.submit}
        />
      </PracticeDock>
    </section>
  );
};

const LearnLessonWorkspace = ({ ownerId, lesson }: Props) => {
  const query = useLearnSession(ownerId, lesson.id);
  if (query.data)
    return (
      <ActiveLesson
        key={query.data.id}
        ownerId={ownerId}
        lesson={lesson}
        session={query.data}
        query={query}
      />
    );
  return (
    <div className="journal-practice" role="status">
      <Link className="practice-back" to="/app/learn">
        ← Back to chapter
      </Link>
      {query.isError ? (
        <div role="alert" className="practice-error">
          <p>The lesson could not load.</p>
          <button type="button" className="practice-secondary" onClick={() => query.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <p className="practice-status">Opening your lesson…</p>
      )}
    </div>
  );
};
export default LearnLessonWorkspace;
