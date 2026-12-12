import { useState } from 'react';
import JournalOverflow from '../journal/JournalOverflow';
import LessonNavigation, { type LessonAction } from '../journal-practice/LessonNavigation';
import { LearnDialog, type LessonPanel } from './LearnSessionControls';
import type { LearnAction, LearnLesson, LearnSession } from './types';
import '../journal/journalDesk.css';

type Props = {
  session: LearnSession;
  lesson: LearnLesson;
  busy: boolean;
  onNavigate: (action: LearnAction) => void;
};

function position({ state, nextStep }: LearnSession, lesson: LearnLesson) {
  const { phase, index } = state;
  const { checkCount, exerciseCount } = lesson;
  if (phase === 'check') return { index, count: checkCount };
  if (phase === 'exercise') return { index, count: exerciseCount };
  const count = exerciseCount || checkCount;
  return { index: phase === 'ready' ? (nextStep?.index ?? 0) : count - 1, count };
}

function afterExplanation(session: LearnSession, lesson: LearnLesson) {
  const { reviewing } = session.state;
  if (reviewing) return { label: 'Finish review', short: 'Finish', finish: true };
  if (!lesson.exerciseCount) return { label: 'Finish lesson', short: 'Finish', finish: true };
  return { label: 'Continue to workbook', short: 'Next' };
}

function advanceLabel(session: LearnSession, lesson: LearnLesson) {
  const { phase, index } = session.state;
  if (phase === 'complete') return { label: 'Review explanations', short: 'Review' };
  if (phase === 'ready') return { label: 'Start workbook', short: 'Start' };
  if (phase === 'exercise')
    return index + 1 < lesson.exerciseCount
      ? { label: 'Next question', short: 'Next' }
      : { label: 'Finish set', short: 'Finish', finish: true };
  if (index + 1 < lesson.checkCount) return { label: 'Next explanation', short: 'Next' };
  return afterExplanation(session, lesson);
}

function forward({ session, lesson, busy, onNavigate }: Props): LessonAction {
  const { phase, answered } = session.state;
  const locked = phase === 'exercise' && !answered;
  return {
    ...advanceLabel(session, lesson),
    disabled: busy || locked,
    hint: locked ? 'Answer this question before moving on' : undefined,
    onClick: () => onNavigate(phase === 'complete' ? 'review' : 'next'),
  };
}

function destinations(
  { phase, index, completed, reviewing }: LearnSession['state'],
  lesson: LearnLesson
) {
  const links: Array<{ action: LearnAction; label: string }> = [];
  if (phase === 'check' && index > 0)
    links.push({ action: 'previous', label: 'Previous explanation' });
  if (phase !== 'check') links.push({ action: 'understand', label: 'Back to explanations' });
  if (phase === 'exercise') links.push({ action: 'ready', label: 'Workbook introduction' });
  if (lesson.exerciseCount && ['check', 'complete'].includes(phase))
    links.push({ action: 'workbook', label: 'Go to workbook' });
  if (phase !== 'complete' && (completed || reviewing))
    links.push({ action: 'reflect', label: 'Return to summary' });
  return links;
}

const LessonOptions = ({ session, lesson, busy, onNavigate }: Props) => {
  const [panel, setPanel] = useState<LessonPanel>();
  const links = destinations(session.state, lesson);
  const show = (kind: LessonPanel['kind'], target: HTMLElement) => {
    const menu = target.closest('details');
    const opener = menu?.querySelector('summary') ?? target;
    if (menu) menu.open = false;
    opener.focus({ preventScroll: true });
    setPanel({ kind, opener });
  };
  return (
    <>
      <JournalOverflow label="Lesson options">
        <div className="max-h-[calc(100dvh-165px)] overflow-y-auto">
          {links.map(({ action, label }) => (
            <button
              type="button"
              key={action}
              disabled={busy}
              className="journal-menu-item"
              onClick={(event) => {
                event.currentTarget.closest('details')?.removeAttribute('open');
                onNavigate(action);
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="journal-menu-item"
            onClick={(e) => show('reference', e.currentTarget)}
          >
            Quick reference
          </button>
          <button
            type="button"
            className="journal-menu-item"
            onClick={(e) => show('keyboard', e.currentTarget)}
          >
            Keyboard
          </button>
          <button
            type="button"
            className="journal-menu-item"
            disabled={busy}
            onClick={(e) => show('restart', e.currentTarget)}
          >
            Start this lesson over
          </button>
        </div>
      </JournalOverflow>
      {panel && (
        <LearnDialog
          panel={panel}
          lesson={lesson}
          busy={busy}
          onClose={() => setPanel(undefined)}
          onRestart={() => onNavigate('restart')}
        />
      )}
    </>
  );
};

type NavigationProps = Props & { hasHistory: boolean };

function hasMessages({ hasHistory, session }: NavigationProps) {
  // A learner can move past explanations without sending a reply.
  return hasHistory || session.state.turns.length > 0;
}

const LearnStageNavigation = (props: NavigationProps) => {
  const { session, lesson } = props;
  return (
    <LessonNavigation
      title={lesson.title}
      {...position(session, lesson)}
      back={{ label: 'Back to chapter', short: 'Chapter', to: '/app/learn' }}
      forward={forward(props)}
      options={<LessonOptions key={session.state.phase} {...props} />}
      hasMessages={hasMessages(props)}
    />
  );
};
export default LearnStageNavigation;
