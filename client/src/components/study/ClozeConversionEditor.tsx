import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import type { PendingClozeConversion } from '../../lib/clozeConversionStorage';
import useClozeConversion from '../../hooks/useClozeConversion';
import ClozeConversionForm from './ClozeConversionForm';
import ClozeConversionPreview from './ClozeConversionPreview';

function canChangeChoices(pending: PendingClozeConversion) {
  return !pending.receipt || pending.rejected;
}

const ConversionSession = ({
  owner,
  onConverted,
}: {
  owner: string;
  onConverted: (id: string) => void;
}) => {
  const { t } = useTranslation('study');
  const state = useClozeConversion(owner, onConverted);
  return (
    <section className="space-y-4" aria-busy={state.busy}>
      <h2 className="text-xl font-semibold">{t('clozeConversion.title')}</h2>
      {state.error && <p role="alert">{state.error}</p>}
      {state.loaded && !state.pending && (
        <ClozeConversionForm onPreview={(definition) => state.start(definition)} />
      )}
      {state.pending && (
        <>
          {state.plan ? (
            <ClozeConversionPreview plan={state.plan} />
          ) : (
            <p>
              {t(
                state.pending.receipt
                  ? 'clozeConversion.pendingApply'
                  : 'clozeConversion.pendingPreview'
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {state.plan ? (
              <button
                type="button"
                className="app-button-primary"
                disabled={state.busy}
                onClick={() => state.apply()}
              >
                {t('clozeConversion.apply')}
              </button>
            ) : (
              <button
                type="button"
                className="app-button-primary"
                disabled={state.busy}
                onClick={() => state.retry()}
              >
                {t('clozeConversion.retry')}
              </button>
            )}
            {canChangeChoices(state.pending) && (
              <button
                type="button"
                className="app-button-secondary"
                disabled={state.busy}
                onClick={() => state.reset()}
              >
                {t('clozeConversion.startAgain')}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
};

const ClozeConversionEditor = ({ onConverted }: { onConverted: (id: string) => void }) => {
  const { user } = useAuth();
  return user ? (
    <ConversionSession key={user.id} owner={String(user.id)} onConverted={onConverted} />
  ) : null;
};

export default ClozeConversionEditor;
