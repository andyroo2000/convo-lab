import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClozeContext, ClozeContextContent } from '../../lib/clozeContextApi';
import { changeClozeSentence, clozeParts, clozeSelection } from './clozeContextSelection';
import type { ClozeGenerationKind } from '../../lib/clozeGenerationApi';
import ClozeContextSpeechSettings from './ClozeContextSpeechSettings';

interface Props {
  context: ClozeContext;
  busy: boolean;
  onSave: (content: ClozeContextContent) => void;
  onPreview: (content: ClozeContextContent) => void;
  onDirty: (dirty: boolean) => void;
  onGenerate: (content: ClozeContextContent, kind: ClozeGenerationKind) => void;
  generationBusy: boolean;
}

const ClozeContextForm = ({
  context,
  busy,
  onSave,
  onPreview,
  onDirty,
  onGenerate,
  generationBusy,
}: Props) => {
  const { t } = useTranslation('study');
  const [content, setContent] = useState<ClozeContextContent>(
    context.draft ?? context.published ?? { sentence: '' }
  );
  const sentenceRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    onDirty(
      JSON.stringify(content) !==
        JSON.stringify(context.draft ?? context.published ?? { sentence: '' })
    );
  }, [content, context, onDirty]);
  const selectBlank = () => {
    const input = sentenceRef.current;
    if (!input || input.selectionEnd <= input.selectionStart) return;
    setContent((previous) => ({
      ...previous,
      ...clozeSelection(previous.sentence, input.selectionStart, input.selectionEnd),
    }));
  };
  const textFields = ['reading', 'translation', 'cue', 'source_reference'] as const;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(content);
      }}
    >
      <fieldset disabled={busy} className="space-y-4">
        <label className="block space-y-1" htmlFor="cloze-sentence">
          <span>{t('clozeContexts.sentence')}</span>
          <textarea
            id="cloze-sentence"
            ref={sentenceRef}
            className="w-full rounded-lg border p-3"
            value={content.sentence}
            onChange={(event) => setContent(changeClozeSentence(content, event.target.value))}
            maxLength={1000}
            rows={3}
          />
        </label>
        <p className="text-sm text-gray-600">{t('clozeContexts.selectHelp')}</p>
        <button className="app-button-secondary" type="button" onClick={selectBlank}>
          {t('clozeContexts.selectBlank')}
        </button>
        <p>
          <strong>{t('clozeContexts.answer')}:</strong>{' '}
          {clozeParts(content).answer || t('clozeContexts.noSelection')}
        </p>
        {textFields.map((field) => (
          <label className="block space-y-1" key={field} htmlFor={`cloze-${field}`}>
            <span>{t(`clozeContexts.${field}`)}</span>
            <textarea
              className="w-full rounded-lg border p-3"
              id={`cloze-${field}`}
              value={content[field] ?? ''}
              rows={field === 'cue' ? 1 : 2}
              onChange={(event) => setContent({ ...content, [field]: event.target.value })}
            />
          </label>
        ))}
        <label className="block space-y-1" htmlFor="cloze-alternatives">
          <span>{t('clozeContexts.alternatives')}</span>
          <input
            className="w-full rounded-lg border p-3"
            id="cloze-alternatives"
            value={content.accepted_answers?.join('、') ?? ''}
            onChange={(event) =>
              setContent({
                ...content,
                accepted_answers: event.target.value.split('、').filter(Boolean),
              })
            }
          />
        </label>
        <ClozeContextSpeechSettings
          content={content}
          onChange={setContent}
          generationBusy={generationBusy}
          onGenerate={onGenerate}
        />
        <p className="text-sm">
          {t(content.audio_asset_id ? 'clozeContexts.audioReady' : 'clozeContexts.audioNeeded')}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="app-button-secondary"
            onClick={() => setContent(context.draft ?? context.published ?? { sentence: '' })}
          >
            {t('clozeContexts.discard')}
          </button>
          <button type="submit" className="app-button-primary" disabled={!content.sentence.trim()}>
            {t('clozeContexts.saveDraft')}
          </button>
          <button
            type="button"
            className="app-button-secondary"
            disabled={!content.blank_length}
            onClick={() => onPreview(content)}
          >
            {t('clozeContexts.preview')}
          </button>
        </div>
      </fieldset>
    </form>
  );
};

export default ClozeContextForm;
