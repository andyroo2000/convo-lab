import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultClozePolicy, type ClozePolicy } from '../../lib/clozePolicyApi';
import type { ClozePilotTarget } from '../../lib/clozePilotApi';
import ClozePolicySiblings from './ClozePolicySiblings';

const toggleKeys = [
  'enabled',
  'replaceMeaning',
  'replaceAudio',
  'keepMeaning',
  'keepListening',
] as const;

const ClozePolicyForm = ({
  policy,
  target,
  busy,
  onSave,
}: {
  policy?: ClozePolicy;
  target: ClozePilotTarget;
  busy: boolean;
  onSave: (policy: ClozePolicy) => Promise<void>;
}) => {
  const { t } = useTranslation('study');
  const [draft, setDraft] = useState<ClozePolicy>(policy ?? defaultClozePolicy);
  const update = <K extends keyof ClozePolicy>(key: K, value: ClozePolicy[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }));
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <fieldset disabled={busy} className="space-y-4">
        <label className="block" htmlFor="cloze-policy-path">
          {t('clozePolicy.path')}
          <select
            className="app-input mt-1 block w-full"
            id="cloze-policy-path"
            value={draft.path}
            onChange={(event) => update('path', event.target.value as ClozePolicy['path'])}
          >
            {(['production_first', 'recognition_first', 'keep_both'] as const).map((path) => (
              <option key={path} value={path}>
                {t(`clozePolicy.paths.${path}`)}
              </option>
            ))}
          </select>
        </label>
        {draft.path === 'recognition_first' && (
          <label className="block" htmlFor="cloze-policy-unlock">
            {t('clozePolicy.unlockAfter')}
            <select
              className="app-input mt-1 block w-full"
              id="cloze-policy-unlock"
              value={draft.unlockAfter}
              onChange={(event) =>
                update('unlockAfter', event.target.value as ClozePolicy['unlockAfter'])
              }
            >
              {(['successful_retrieval', 'guru', 'master'] as const).map((value) => (
                <option key={value} value={value}>
                  {t(`clozePolicy.unlocks.${value}`)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block" htmlFor="cloze-policy-separation">
          {t('clozePolicy.separation')}
          <input
            className="app-input mt-1 block w-full"
            type="number"
            min={24}
            max={168}
            step={1}
            required
            id="cloze-policy-separation"
            value={draft.separationHours}
            onChange={(event) => update('separationHours', Number(event.target.value))}
          />
        </label>
        {toggleKeys.map((key) => (
          <label className="flex items-center gap-2" key={key} htmlFor={`cloze-policy-${key}`}>
            <input
              id={`cloze-policy-${key}`}
              type="checkbox"
              checked={draft[key]}
              onChange={(event) => update(key, event.target.checked)}
            />
            {t(`clozePolicy.${key}`)}
          </label>
        ))}
        <p className="text-sm text-slate-500">{t('clozePolicy.explanation')}</p>
        <ClozePolicySiblings target={target} policy={draft} onChange={setDraft} />
        <button className="app-button-primary" type="submit">
          {t('clozePolicy.save')}
        </button>
      </fieldset>
    </form>
  );
};
export default ClozePolicyForm;
