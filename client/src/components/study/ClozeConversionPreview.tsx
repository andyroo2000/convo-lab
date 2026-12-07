import { useTranslation } from 'react-i18next';
import type { ClozeConversionPlan } from '../../lib/clozeConversionApi';
import ClozeContextPreview from './ClozeContextPreview';
import { conversionDueDate } from '../../lib/clozeConversionDraft';

const ClozeConversionPreview = ({ plan }: { plan: ClozeConversionPlan }) => {
  const { t } = useTranslation('study');
  const { definition } = plan;
  const anchor = plan.cards.find((card) => card.id === definition.productionCardId);
  return (
    <section className="space-y-4" aria-label={t('clozeConversion.preview')}>
      <h3 className="text-xl font-semibold">
        {definition.label}（{definition.reading}）
      </h3>
      <p>{definition.sense}</p>
      <p>
        {t('clozeConversion.result', {
          contexts: definition.contexts.length,
          retired: definition.retireProductionCardIds.length,
        })}
      </p>
      {anchor && (
        <p>
          {t('clozeConversion.keptSchedule', {
            status: anchor.studyStatus,
            due: conversionDueDate(anchor.dueAt),
          })}
        </p>
      )}
      <p>{t('clozeConversion.preservation')}</p>
      <ul className="space-y-3">
        {definition.contexts.map(({ id, content }) => (
          <li key={id}>
            <ClozeContextPreview content={content} />
          </li>
        ))}
      </ul>
      <ul>
        {definition.recognitionCardIds.map((id) => (
          <li key={id}>
            {t(`clozeConversion.roles.${definition.roles[id] ?? 'comprehension'}`)} —{' '}
            {plan.cards.find((card) => card.id === id)?.studyStatus}
          </li>
        ))}
      </ul>
      <p className="text-sm text-gray-600">{t('clozeConversion.separation')}</p>
    </section>
  );
};

export default ClozeConversionPreview;
