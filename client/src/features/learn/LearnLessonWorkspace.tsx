import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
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

const AnswerOptions = ({ onContinue }: { onContinue: () => void }) => (
  <div className="mx-auto flex max-w-[962px] items-center justify-between gap-3 px-4 text-sm text-[#39582d] [.dark_&]:text-[#d5e8c7]">
    <span>Revise your answer or ask a question below.</span>
    <button
      type="button"
      className="flex min-h-11 shrink-0 items-center gap-1.5 font-medium hover:underline"
      onClick={onContinue}
    >
      Move on <ArrowRight size={16} aria-hidden="true" />
    </button>
  </div>
);

const PracticeChoices = ({ navigate }: Pick<ReturnType<typeof useLearnAdvance>, 'navigate'>) => (
  <div
    className="flex justify-center gap-3 pb-2 text-sm font-medium"
    role="group"
    aria-label="Practice options"
  >
    <button type="button" className="practice-primary" onClick={() => navigate('practice')}>
      Yes, please
    </button>
    <button type="button" className="practice-secondary" onClick={() => navigate('skipPractice')}>
      No, thanks
    </button>
  </div>
);

function replyChoices(
  state: LearnSession['state'],
  navigate: ReturnType<typeof useLearnAdvance>['navigate']
) {
  if (state.practiceOffer) return <PracticeChoices navigate={navigate} />;
  if (state.phase === 'exercise' && state.answered)
    return <AnswerOptions onContinue={() => navigate('next')} />;
  return null;
}

function offerYes(session: LearnSession, stepKey: string) {
  if (session.state.phase !== 'check' || session.state.practiceOffer) return false;
  if (session.prompt?.prompt !== 'Does that make sense so far?') return false;
  return !session.state.turns.some((turn) => turn.stepKey === stepKey);
}

const ActiveLesson = ({ ownerId, lesson, query, session: saved }: ActiveProps) => {
  const { tutor, narrator } = useLearnPortraits(ownerId);
  const [typography] = useState(readTypography);
  const reply = useLearnReply(saved, (action, text) => query.send({ action, text }));
  const session = reply.display;
  const flow = useLearnStepFocus(session, query);
  const prefix = `learn-draft:${ownerId}:${session.id}:`;
  const busy = query.busy || flow.intro.busy || reply.followUp.busy || Boolean(reply.motion);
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
        {!busy && replyChoices(session.state, advance.navigate)}
        <LearnSessionFeedback
          busy={query.busy}
          error={query.sendError}
          savingProgress={query.savingProgress}
          onReload={() => query.refetch()}
        />
        <LearnComposer
          key={advance.generation}
          fieldRef={advance.field}
          storageKey={advance.storageKey}
          suggestYes={offerYes(session, flow.current.key)}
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
