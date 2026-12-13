import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ulid } from 'ulid';
import { changeClozeContext, getClozeContexts, type ClozeContext } from '../../lib/clozeContextApi';
import ClozeExampleEditor from './ClozeExampleEditor';

async function findEditableExample(targetId: string, contextId: string) {
  const { contexts } = await getClozeContexts(targetId);
  return contexts.find((item) => item.id === contextId && !item.removedAt && !item.disabledAt);
}

function useExamplePreview(targetId: string, contextId: string) {
  const { t } = useTranslation('study');
  const [context, setContext] = useState<ClozeContext | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const preview = useRef({ version: -1, id: '' });

  useEffect(() => {
    let active = true;
    const open = async () => {
      const example = await findEditableExample(targetId, contextId);
      if (!active) return;
      if (!example) throw new Error(t('clozePilot.exampleUnavailable'));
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
  }, [targetId, contextId, retry, t]);

  return { context, error, retry: () => setRetry((count) => count + 1) };
}

interface Props {
  targetId: string;
  contextId: string;
  onClose?: () => void;
  onPreviewed?: () => void;
  onSaved?: () => void;
}

const LinkedClozeContextEditor = ({
  targetId,
  contextId,
  onClose,
  onPreviewed,
  onSaved,
}: Props) => {
  const { t } = useTranslation('study');
  const { context, error, retry } = useExamplePreview(targetId, contextId);
  useEffect(() => {
    if (context) onPreviewed?.();
  }, [context, onPreviewed]);
  if (context) {
    return (
      <ClozeExampleEditor
        key={context.id}
        initialContext={context}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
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
