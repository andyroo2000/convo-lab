import { useTranslation } from 'react-i18next';
import type { ClozeContextContent } from '../../lib/clozeContextApi';
import VoiceSelect from '../common/VoiceSelect';
import type { ClozeGenerationKind } from '../../lib/clozeGenerationApi';

interface Props {
  content: ClozeContextContent;
  generationBusy: boolean;
  onGenerate: (content: ClozeContextContent, kind: ClozeGenerationKind) => void;
  onChange: (content: ClozeContextContent) => void;
}
const ClozeContextSpeechSettings = ({ content, onChange, generationBusy, onGenerate }: Props) => {
  const { t } = useTranslation('study');
  const update = (field: 'voice_id' | 'pronunciation', value: string) =>
    onChange({ ...content, [field]: value, audio_asset_id: null, audio_text: null });
  return (
    <div className="space-y-3">
      <VoiceSelect
        id="cloze-voice"
        label={t('form.answerAudioVoice')}
        language="ja"
        value={content.voice_id ?? 'fishaudio:875668667eb94c20b09856b971d9ca2f'}
        onChange={(voice) => update('voice_id', voice)}
      />
      <label className="block space-y-1" htmlFor="cloze-pronunciation">
        <span>{t('clozeContexts.pronunciation')}</span>
        <input
          id="cloze-pronunciation"
          className="w-full rounded-lg border p-3"
          value={content.pronunciation ?? ''}
          onChange={(event) => update('pronunciation', event.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {(['reading', 'speech'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className="app-button-secondary"
            disabled={generationBusy || !content.sentence.trim()}
            onClick={() => onGenerate(content, kind)}
          >
            {t(
              kind === 'reading' ? 'clozeContexts.generateReading' : 'clozeContexts.generateSpeech'
            )}
          </button>
        ))}
      </div>
    </div>
  );
};
export default ClozeContextSpeechSettings;
