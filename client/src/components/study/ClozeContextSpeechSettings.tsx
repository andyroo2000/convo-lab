import { useTranslation } from 'react-i18next';
import type { ClozeContextContent } from '../../lib/clozeContextApi';
import ClozeVoiceSelect from './ClozeVoiceSelect';
import type { ClozeGenerationKind } from '../../lib/clozeGenerationApi';

interface Props {
  content: ClozeContextContent;
  generationBusy: boolean;
  onGenerate: (content: ClozeContextContent, kind: ClozeGenerationKind) => void;
  onChange: (content: ClozeContextContent) => void;
}
const ClozeContextSpeechSettings = ({ content, onChange, generationBusy, onGenerate }: Props) => {
  const { t } = useTranslation('study');
  const update = (field: 'voice_id' | 'pronunciation', value: string | null) =>
    onChange({ ...content, [field]: value, audio_asset_id: null, audio_text: null });
  return (
    <div className="space-y-3">
      <ClozeVoiceSelect
        id="cloze-voice"
        value={content.voice_id ?? ''}
        onChange={(voice) => update('voice_id', voice || null)}
      />
      <details open={Boolean(content.pronunciation) || undefined}>
        <summary className="cursor-pointer text-sm">{t('clozeContexts.pronunciation')}</summary>
        <input
          id="cloze-pronunciation"
          aria-label={t('clozeContexts.pronunciation')}
          className="w-full rounded-lg border p-3"
          value={content.pronunciation ?? ''}
          onChange={(event) => update('pronunciation', event.target.value)}
        />
      </details>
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
