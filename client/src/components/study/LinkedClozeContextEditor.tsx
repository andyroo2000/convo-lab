import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ulid } from 'ulid';
import { changeClozeContext, getClozeContexts, type ClozeContext } from '../../lib/clozeContextApi';
import useClozePlayback from '../../hooks/useClozePlayback';
import ClozeExampleEditor from './ClozeExampleEditor';
import StudyAudioExposureContext from './studyAudioExposureContext';

type EditorMode = 'authoring' | 'review';

async function findEditableExample(targetId: string, contextId: string, unavailable: string) {
  const { contexts } = await getClozeContexts(targetId);
  const example = contexts.find(
    (item) => item.id === contextId && !item.removedAt && !item.disabledAt
  );
  if (!example) throw new Error(unavailable);
  return example;
}

function useEditableExample(targetId: string, contextId: string, mode: EditorMode) {
  const { t } = useTranslation('study');
  const [context, setContext] = useState<ClozeContext | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const preview = useRef({ version: -1, id: '' });

  useEffect(() => {
    let active = true;
    const open = async () => {
      const example = await findEditableExample(
        targetId,
        contextId,
        t('clozePilot.exampleUnavailable')
      );
      if (!active) return;
      // A revealed review already recorded this exposure. A separate preview
      // would prime the attempt and prevent its grade from scheduling the card.
      if (mode === 'review') {
        setContext(example);
        return;
      }
      if (preview.current.version !== example.editorVersion) {
        preview.current = { version: example.editorVersion, id: ulid().toLowerCase() };
      }
      const result = await changeClozeContext(targetId, contextId, {
        action: 'preview',
        expectedVersion: example.editorVersion,
        previewId: preview.current.id,
      });
      if (active) setContext(result.context);
    };
    setError('');
    open().catch((failure: unknown) => {
      if (active) setError(failure instanceof Error ? failure.message : String(failure));
    });
    return () => {
      active = false;
    };
  }, [targetId, contextId, mode, retry, t]);

  return { context, error, retry: () => setRetry((count) => count + 1) };
}

const AuthoringAudio = ({ targetId, children }: { targetId: string; children: ReactNode }) => {
  const { enqueueActivity, flush } = useClozePlayback();
  const recordAudio = useCallback(() => {
    enqueueActivity({ targetId, kind: 'audio' });
    flush().catch(() => {});
  }, [enqueueActivity, flush, targetId]);
  return (
    <StudyAudioExposureContext.Provider value={recordAudio}>
      {children}
    </StudyAudioExposureContext.Provider>
  );
};

interface Props {
  targetId: string;
  contextId: string;
  onClose?: () => void;
  mode?: EditorMode;
  onSaved?: () => void;
}

const LinkedClozeContextEditor = ({
  targetId,
  contextId,
  onClose,
  mode = 'authoring',
  onSaved,
}: Props) => {
  const { t } = useTranslation('study');
  const { context, error, retry } = useEditableExample(targetId, contextId, mode);
  if (context) {
    const editor = (
      <ClozeExampleEditor
        key={context.id}
        initialContext={context}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
    // During review the parent records playback against the original attempt.
    if (mode === 'review') return editor;
    return <AuthoringAudio targetId={targetId}>{editor}</AuthoringAudio>;
  }
  return (
    <div className="space-y-3">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button type="button" className="app-button-secondary" onClick={retry}>
            {t('clozeContexts.reload')}
          </button>
        </>
      ) : (
        <p role="status">{t('clozePilot.opening')}</p>
      )}
      {onClose && (
        <button type="button" className="app-button-secondary" onClick={onClose}>
          {t('editor.cancel')}
        </button>
      )}
    </div>
  );
};

export default LinkedClozeContextEditor;
