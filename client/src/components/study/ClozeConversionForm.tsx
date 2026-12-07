import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClozeConversionDefinition } from '../../lib/clozeConversionApi';
import { buildClozeConversion, type ConversionChoices } from '../../lib/clozeConversionDraft';
import ClozeConversionPicker from './ClozeConversionPicker';
import ClozeConversionSelection from './ClozeConversionSelection';

const ClozeConversionForm = ({
  onPreview,
}: {
  onPreview: (definition: ClozeConversionDefinition) => void;
}) => {
  const { t } = useTranslation('study');
  const [choices, setChoices] = useState<ConversionChoices>({
    cards: [],
    anchorId: '',
    label: '',
    reading: '',
    sense: '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    roles: {},
  });
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const change = (next: ConversionChoices) => {
    setChoices(next);
    setConfirmed(false);
    setError(null);
  };
  const preview = () => {
    try {
      onPreview(buildClozeConversion(choices));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  };
  return (
    <div className="space-y-4">
      <p>{t('clozeConversion.instructions')}</p>
      <ClozeConversionPicker
        selected={choices.cards}
        onAdd={(card) => change({ ...choices, cards: [...choices.cards, card] })}
      />
      <ClozeConversionSelection choices={choices} onChange={change} />
      <div className="grid gap-3 sm:grid-cols-2">
        {(['label', 'reading', 'sense', 'timeZone'] as const).map((field) => (
          <label key={field} htmlFor={`conversion-${field}`} className="block">
            {t(`clozeConversion.fields.${field}`)}
            <input
              className="mt-1 block w-full rounded-lg border p-2"
              id={`conversion-${field}`}
              value={choices[field]}
              onChange={(event) => change({ ...choices, [field]: event.target.value })}
            />
          </label>
        ))}
      </div>
      <label htmlFor="conversion-confirm" className="block">
        <input
          type="checkbox"
          id="conversion-confirm"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />{' '}
        {t('clozeConversion.confirm')}
      </label>
      {error && <p role="alert">{t(error, { defaultValue: error })}</p>}
      <button
        className="app-button-primary"
        type="button"
        disabled={
          !confirmed ||
          !choices.anchorId ||
          !choices.label.trim() ||
          !choices.reading.trim() ||
          !choices.sense.trim() ||
          !choices.timeZone.trim()
        }
        onClick={preview}
      >
        {t('clozeConversion.preview')}
      </button>
    </div>
  );
};

export default ClozeConversionForm;
