import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useClozePolicy from '../../hooks/useClozePolicy';
import ClozePolicyForm from './ClozePolicyForm';

const ClozePolicyEditor = ({ targetId }: { targetId: string }) => {
  const { t } = useTranslation('study');
  const { target, busy, error, saved, save, reload } = useClozePolicy(targetId);
  return (
    <section className="space-y-4" aria-busy={busy}>
      <Link to="/app/study/cloze-pilot">{t('clozePolicy.back')}</Link>
      <h2 className="text-xl font-semibold">{t('clozePolicy.title')}</h2>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">{t('clozePolicy.saved')}</p>}
      {target && (
        <ClozePolicyForm
          key={`${target.id}:${target.policyVersion}`}
          policy={target.policy}
          target={target}
          busy={busy}
          onSave={save}
        />
      )}
      <button type="button" className="app-button-secondary" disabled={busy} onClick={reload}>
        {t('clozePolicy.reload')}
      </button>
    </section>
  );
};
export default ClozePolicyEditor;
