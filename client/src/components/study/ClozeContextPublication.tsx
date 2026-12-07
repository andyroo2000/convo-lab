import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClozeContext, ClozeContextChange } from '../../lib/clozeContextApi';
import useClozeSourceRetirement from '../../hooks/useClozeSourceRetirement';

type Options = Pick<
  ClozeContextChange,
  'retireSource' | 'retireSameSenseConfirmed' | 'expectedPolicyVersion'
>;
interface Props {
  context: ClozeContext;
  busy: boolean;
  onPublish: (options: Options) => Promise<boolean>;
}

const ClozeContextPublication = ({ context, busy, onPublish }: Props) => {
  const { t } = useTranslation('study');
  const { plan, loading, error, preview } = useClozeSourceRetirement(context);
  const [confirmed, setConfirmed] = useState(false);
  const { draft } = context;
  if (!draft) return null;
  return (
    <div className="space-y-3">
      <button
        type="button"
        className="app-button-primary"
        disabled={busy || loading}
        onClick={() => onPublish({})}
      >
        {t('clozeContexts.publish')}
      </button>
      {draft.source_card_id && (
        <button
          type="button"
          className="app-button-secondary"
          disabled={busy || loading}
          onClick={() => {
            setConfirmed(false);
            preview();
          }}
        >
          {t('clozeContexts.retirement.preview')}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {plan && (
        <fieldset className="space-y-2 rounded-lg border p-3" disabled={busy || loading}>
          <legend>{t('clozeContexts.retirement.title')}</legend>
          <p>{plan.source.answer.restoredText || plan.source.answer.expression}</p>
          <p>{t('clozeContexts.retirement.preserve')}</p>
          <label className="block" htmlFor={`retire-${context.id}`}>
            <input
              type="checkbox"
              id={`retire-${context.id}`}
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{' '}
            {t('clozeContexts.retirement.confirm')}
          </label>
          <button
            type="button"
            className="app-button-primary"
            disabled={!confirmed}
            onClick={() =>
              onPublish({
                retireSource: true,
                retireSameSenseConfirmed: true,
                expectedPolicyVersion: plan.policyVersion,
              })
            }
          >
            {t('clozeContexts.retirement.publish')}
          </button>
        </fieldset>
      )}
    </div>
  );
};

export default ClozeContextPublication;
