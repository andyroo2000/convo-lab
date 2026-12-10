import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getSelectableTtsVoices } from '@languageflow/shared/src/voiceSelection';
import VoiceSelect from '../common/VoiceSelect';

interface Props {
  id: string;
  value: string;
  disabled?: boolean;
  onChange: (voice: string) => void;
}

const ClozeVoiceSelect = ({ id, value, disabled, onChange }: Props) => {
  const { t } = useTranslation('study');
  const previous = useRef('');
  return (
    <div className="space-y-2">
      <label htmlFor={`${id}-random`} className="flex items-center gap-2">
        <input
          id={`${id}-random`}
          type="checkbox"
          checked={!value}
          disabled={disabled}
          onChange={(event) => {
            if (event.target.checked) {
              previous.current = value;
              onChange('');
            } else {
              onChange(previous.current || getSelectableTtsVoices('ja')[0].id);
            }
          }}
        />
        {t('clozePilot.randomVoice')}
      </label>
      {value && (
        <VoiceSelect
          id={id}
          label={t('form.answerAudioVoice')}
          language="ja"
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      )}
    </div>
  );
};

export default ClozeVoiceSelect;
