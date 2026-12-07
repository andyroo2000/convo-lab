import { useTranslation } from 'react-i18next';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import useClozeConversionSearch from '../../hooks/useClozeConversionSearch';
import { conversionCardId, conversionCardLabel } from '../../lib/clozeConversionDraft';

interface Props {
  selected: StudyCardSummary[];
  onAdd: (card: StudyCardSummary) => void;
}
const ClozeConversionPicker = ({ selected, onAdd }: Props) => {
  const { t } = useTranslation('study');
  const { query, setQuery, cards, cursor, busy, error, search } = useClozeConversionSearch();
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <input
          aria-label={t('clozeContexts.search')}
          className="min-w-0 flex-1 rounded-lg border p-2"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <button type="submit" className="app-button-secondary" disabled={busy || !query.trim()}>
          {t('clozeContexts.search')}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul className="max-h-64 space-y-2 overflow-auto">
        {cards.map((card) => (
          <li key={conversionCardId(card)}>
            <button
              type="button"
              className="w-full rounded-lg border p-3 text-left"
              disabled={selected.some((item) => conversionCardId(item) === conversionCardId(card))}
              onClick={() => onAdd(card)}
            >
              {conversionCardLabel(card)}{' '}
              <span className="text-sm text-gray-500">({card.cardType})</span>
            </button>
          </li>
        ))}
      </ul>
      {cursor && (
        <button
          className="app-button-secondary"
          type="button"
          disabled={busy}
          onClick={() => search(true)}
        >
          {t('clozeConversion.more')}
        </button>
      )}
    </section>
  );
};

export default ClozeConversionPicker;
