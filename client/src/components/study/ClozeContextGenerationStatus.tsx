import { useTranslation } from 'react-i18next';
import type useClozeGeneration from '../../hooks/useClozeGeneration';

interface Props {
  state: ReturnType<typeof useClozeGeneration>;
  dirty: boolean;
  onLoad?: () => Promise<void>;
}

function generationInfo(state: Props['state']) {
  const status = state.generation?.status ?? 'queued';
  return {
    status,
    failure: state.generation?.error,
    canDismiss: Boolean(state.error) || ['ready', 'stale', 'failed'].includes(status),
  };
}

const ClozeContextGenerationStatus = ({ state, dirty, onLoad }: Props) => {
  const { t } = useTranslation('study');
  const { error, request } = state;
  const { status, failure, canDismiss } = generationInfo(state);
  if (!request) return null;
  return (
    <section className="space-y-2 rounded-lg border p-3" aria-live="polite">
      <p>{t(`clozeContexts.generation.${status}`)}</p>
      {error && <p role="alert">{error}</p>}
      {failure && <p>{failure}</p>}
      {status === 'ready' && onLoad && (
        <button type="button" className="app-button-primary" disabled={dirty} onClick={onLoad}>
          {t('clozeContexts.generation.load')}
        </button>
      )}
      {error && (
        <button type="button" className="app-button-secondary" onClick={state.retry}>
          {t('clozeContexts.generation.retry')}
        </button>
      )}
      {canDismiss && (
        <button type="button" className="app-button-secondary" onClick={state.clear}>
          {t('clozeContexts.generation.dismiss')}
        </button>
      )}
      {dirty && <p>{t('clozeContexts.generation.unsaved')}</p>}
    </section>
  );
};
export default ClozeContextGenerationStatus;
