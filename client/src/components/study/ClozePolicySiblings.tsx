import { useTranslation } from 'react-i18next';
import type { ClozePilotTarget } from '../../lib/clozePilotApi';
import type { ClozePolicy } from '../../lib/clozePolicyApi';
import useClozePolicyCards from '../../hooks/useClozePolicyCards';
import ClozePolicySiblingRow from './ClozePolicySiblingRow';

const ClozePolicySiblings = ({
  target,
  policy,
  onChange,
}: {
  target: ClozePilotTarget;
  policy: ClozePolicy;
  onChange: (policy: ClozePolicy) => void;
}) => {
  const { t } = useTranslation('study');
  const siblings = target.cards.filter((card) => card.kind !== 'production');
  const { details, loading, error, show } = useClozePolicyCards(
    target.id,
    siblings.map((card) => card.id)
  );
  if (!siblings.length) return null;
  return (
    <section className="space-y-3" aria-label={t('clozePolicy.siblings.title')}>
      <h3 className="font-semibold">{t('clozePolicy.siblings.title')}</h3>
      <p className="text-sm text-slate-500">{t('clozePolicy.siblings.description')}</p>
      {!details && (
        <button type="button" className="app-button-secondary" disabled={loading} onClick={show}>
          {t('clozePolicy.siblings.show')}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {details &&
        siblings.map((member) => (
          <ClozePolicySiblingRow
            key={member.id}
            member={member}
            card={details.find((card) => card.id === member.id)}
            policy={policy}
            onChange={onChange}
          />
        ))}
    </section>
  );
};
export default ClozePolicySiblings;
