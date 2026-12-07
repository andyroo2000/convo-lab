import { useTranslation } from 'react-i18next';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import type { ConversionChoices } from '../../lib/clozeConversionDraft';
import {
  conversionCardId,
  conversionCardLabel,
  conversionDueDate,
} from '../../lib/clozeConversionDraft';
import type { ConversionRole } from '../../lib/clozeConversionApi';

interface Props {
  choices: ConversionChoices;
  onChange: (choices: ConversionChoices) => void;
}
const ClozeConversionSelection = ({ choices, onChange }: Props) => {
  const { t } = useTranslation('study');
  const remove = (card: StudyCardSummary) =>
    onChange({
      ...choices,
      cards: choices.cards.filter((item) => conversionCardId(item) !== conversionCardId(card)),
    });
  return (
    <ul className="space-y-3">
      {choices.cards.map((card) => {
        const id = conversionCardId(card);
        return (
          <li key={id} className="space-y-2 rounded-xl border p-4">
            <p>{conversionCardLabel(card)}</p>
            <p className="text-sm">
              {t('clozeConversion.schedule', {
                status: card.state.queueState,
                due: conversionDueDate(card.state.dueAt),
              })}
            </p>
            {card.cardType === 'cloze' ? (
              <label htmlFor={`conversion-anchor-${id}`} className="block">
                <input
                  id={`conversion-anchor-${id}`}
                  type="radio"
                  name="conversion-anchor"
                  checked={choices.anchorId === id}
                  onChange={() => onChange({ ...choices, anchorId: id })}
                />{' '}
                {t('clozeConversion.keepSchedule')}
              </label>
            ) : (
              <label htmlFor={`conversion-role-${id}`} className="block">
                {t('clozeConversion.role')}{' '}
                <select
                  id={`conversion-role-${id}`}
                  value={choices.roles[id] ?? 'comprehension'}
                  onChange={(event) =>
                    onChange({
                      ...choices,
                      roles: { ...choices.roles, [id]: event.target.value as ConversionRole },
                    })
                  }
                >
                  {(['comprehension', 'audio', 'meaning', 'reading'] as const).map((role) => (
                    <option key={role} value={role}>
                      {t(`clozeConversion.roles.${role}`)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button className="app-button-secondary" type="button" onClick={() => remove(card)}>
              {t('clozeConversion.remove')}
            </button>
          </li>
        );
      })}
    </ul>
  );
};

export default ClozeConversionSelection;
