import { useTranslation } from 'react-i18next';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import type { ClozePilotTarget } from '../../lib/clozePilotApi';
import type { ClozeCardRole, ClozePolicy } from '../../lib/clozePolicyApi';

const editableRoles = ['audio', 'meaning', 'reading', 'comprehension'] as const;

function cardLabel(card?: StudyCardSummary) {
  return card?.answer.restoredText || card?.answer.expression || card?.prompt.cueText;
}

const ClozePolicySiblingRow = ({
  member,
  card,
  policy,
  onChange,
}: {
  member: ClozePilotTarget['cards'][number];
  card?: StudyCardSummary;
  policy: ClozePolicy;
  onChange: (policy: ClozePolicy) => void;
}) => {
  const { t } = useTranslation('study');
  const role = policy.roles[member.id] ?? member.role ?? 'comprehension';
  const keep = (enabled: boolean) => {
    const ids = new Set(policy.keepCardIds ?? []);
    if (enabled) ids.add(member.id);
    else ids.delete(member.id);
    onChange({ ...policy, keepCardIds: [...ids].sort() });
  };
  return (
    <fieldset className="space-y-2 rounded-lg border p-3">
      <legend>{cardLabel(card)}</legend>
      {card?.answer.meaning && <p className="text-sm">{card.answer.meaning}</p>}
      {role === 'duplicate_production' ? (
        <p>{t('clozePolicy.siblings.duplicate')}</p>
      ) : (
        <label className="block" htmlFor={`role-${member.id}`}>
          {t('clozePolicy.siblings.role')}
          <select
            id={`role-${member.id}`}
            className="app-input mt-1 block w-full"
            value={role}
            onChange={(event) =>
              onChange({
                ...policy,
                roles: { ...policy.roles, [member.id]: event.target.value as ClozeCardRole },
              })
            }
          >
            {editableRoles.map((value) => (
              <option key={value} value={value}>
                {t(`clozePolicy.siblings.roles.${value}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex items-center gap-2" htmlFor={`keep-${member.id}`}>
        <input
          id={`keep-${member.id}`}
          type="checkbox"
          checked={(policy.keepCardIds ?? []).includes(member.id)}
          onChange={(event) => keep(event.target.checked)}
        />
        {t('clozePolicy.siblings.keep')}
      </label>
      {member.policyReason && (
        <p className="text-sm text-slate-500">{t(`clozePolicy.reasons.${member.policyReason}`)}</p>
      )}
    </fieldset>
  );
};
export default ClozePolicySiblingRow;
