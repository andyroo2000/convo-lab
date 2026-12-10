import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StudyMediaRef } from '@languageflow/shared/src/types';
import ClozeVoiceSelect from './ClozeVoiceSelect';
import useClozeGeneration from '../../hooks/useClozeGeneration';
import type { ClozeContext } from '../../lib/clozeContextApi';
import { loadQuizContext, saveQuizVoice, publishQuizAudio } from '../../lib/clozeQuizAudio';
import type { ClozePilotAttempt } from '../../lib/clozePilotApi';

interface Props {
  target: string;
  contextId: string;
  attempt: ClozePilotAttempt;
  onClose: () => void;
  onSaved: (audio: StudyMediaRef) => void;
}

const ClozeQuizAudio = ({ target, contextId, attempt, onSaved, onClose }: Props) => {
  const { t } = useTranslation('study');
  const [context, setContext] = useState<ClozeContext | null>(null);
  const [voice, setVoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const job = useClozeGeneration(target, contextId);

  useEffect(() => {
    let active = true;
    loadQuizContext(target, contextId, attempt)
      .then((current) => {
        if (!active) return;
        if (!current) {
          setError(t('clozePilot.audioChanged'));
          return;
        }
        setContext(current);
        setVoice((current.draft ?? current.published)?.voice_id ?? '');
      })
      .catch((failure: Error) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [target, contextId, attempt, t]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    if (!context) return;
    const saved = await saveQuizVoice(context, voice);
    setContext(saved);
    job.start(saved.editorVersion, 'speech');
  };

  const apply = async () => {
    if (!context || !job.request) return;
    const audio = await publishQuizAudio(context, job.request, attempt);
    if (!audio) throw new Error(t('clozePilot.audioChanged'));
    job.clear();
    onSaved(audio);
  };

  function onCloseAndClear() {
    job.clear();
    onClose();
  }

  return (
    <section aria-label={t('editor.regenerateAudio')} className="mx-auto w-full max-w-xl space-y-3">
      <ClozeVoiceSelect
        id="quiz-audio-voice"
        value={voice}
        onChange={setVoice}
        disabled={!context || busy || Boolean(job.request)}
      />
      {(error || job.error) && <p role="alert">{error || job.error}</p>}
      {job.generation && (
        <p role="status">
          {job.generation.error || t(`clozeContexts.generation.${job.generation.status}`)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {!job.request && (
          <button
            type="button"
            className="app-button-primary"
            disabled={!context || busy}
            onClick={() => run(generate)}
          >
            {t('editor.regenerateAudio')}
          </button>
        )}
        {job.generation?.status === 'ready' && job.request?.kind === 'speech' && (
          <button
            type="button"
            className="app-button-primary"
            disabled={!context || busy}
            onClick={() => run(apply)}
          >
            {t('clozePilot.useAudio')}
          </button>
        )}
        {job.error && (
          <button type="button" className="app-button-secondary" onClick={job.retry}>
            {t('clozeContexts.generation.retry')}
          </button>
        )}
        {['failed', 'stale'].includes(job.generation?.status ?? '') && (
          <button type="button" className="app-button-secondary" onClick={onCloseAndClear}>
            {t('clozeContexts.generation.dismiss')}
          </button>
        )}
        <button type="button" className="app-button-secondary" disabled={busy} onClick={onClose}>
          {t('editor.cancel')}
        </button>
      </div>
    </section>
  );
};

export default ClozeQuizAudio;
