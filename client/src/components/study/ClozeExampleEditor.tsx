import { useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import useClozePlayback from '../../hooks/useClozePlayback';
import type { ClozeContext, ClozeContextContent } from '../../lib/clozeContextApi';
import ClozeContextGenerationStatus from './ClozeContextGenerationStatus';
import ClozeContextSpeechSettings from './ClozeContextSpeechSettings';
import StudyAudioPlayer from './StudyAudioPlayer';
import StudyAudioExposureContext from './studyAudioExposureContext';
import { StudyReplayHost, StudyReplayMount } from './studyReplayContext';
import useClozeExampleEditor, { useExampleForm } from './useClozeExampleEditor';

interface Props {
  initialContext: ClozeContext;
  onClose?: () => void;
  onSaved?: () => void;
}

const ExampleAudio = ({ asset, target }: { asset: string; target: string }) => {
  const { t } = useTranslation('study');
  const { enqueueActivity, flush } = useClozePlayback();
  const recordAudio = useCallback(() => {
    enqueueActivity({ targetId: target, kind: 'audio' });
    flush().catch(() => {});
  }, [enqueueActivity, flush, target]);
  return (
    <div className="flex items-center gap-3">
      <StudyReplayMount.Provider value={null}>
        <StudyReplayHost.Provider value={null}>
          <StudyAudioExposureContext.Provider value={recordAudio}>
            <StudyAudioPlayer
              key={asset}
              url={`/api/media-assets/${encodeURIComponent(asset)}/content`}
              label={t('clozeContexts.playAudio')}
              size="compact"
            />
          </StudyAudioExposureContext.Provider>
        </StudyReplayHost.Provider>
      </StudyReplayMount.Provider>
      <span aria-hidden="true">{t('clozeContexts.playAudio')}</span>
    </div>
  );
};

const fieldClass = 'block w-full rounded-lg border p-2.5 text-base';

const ExampleFields = ({
  fields,
  update,
}: {
  fields: ClozeContextContent;
  update: (value: ClozeContextContent) => void;
}) => {
  const { t } = useTranslation('study');
  return (
    <>
      {(['reading', 'translation', 'cue'] as const).map((key) => (
        <label className="block space-y-1" key={key} htmlFor={`example-${key}`}>
          <span>{t(`clozeContexts.${key}`)}</span>
          <textarea
            id={`example-${key}`}
            className={fieldClass}
            value={fields[key] ?? ''}
            rows={key === 'reading' ? 2 : 1}
            required={key !== 'cue'}
            onChange={(event) => update({ ...fields, [key]: event.target.value })}
          />
        </label>
      ))}
    </>
  );
};

type Editor = ReturnType<typeof useClozeExampleEditor>;

const GenerationFeedback = ({ generation }: Pick<Editor, 'generation'>) => {
  const { t } = useTranslation('study');
  if (!generation.request || generation.readyContext) return null;
  if (generation.error || ['failed', 'stale'].includes(generation.generation?.status ?? '')) {
    return <ClozeContextGenerationStatus state={generation} dirty={false} />;
  }
  return <p role="status">{t('clozePilot.generating')}</p>;
};

const ExampleRecording = ({
  content,
  target,
  locked,
}: {
  content: ClozeContextContent | null;
  target: string;
  locked: boolean;
}) => {
  const { t } = useTranslation('study');
  if (!content || locked) return null;
  if (!content.audio_asset_id) return <p className="text-sm">{t('clozePilot.needAudio')}</p>;
  return <ExampleAudio asset={content.audio_asset_id} target={target} />;
};

const ExampleActions = ({
  editor,
  dirty,
  disabled,
  cancel,
}: {
  editor: Editor;
  dirty: boolean;
  disabled: boolean;
  cancel?: () => void;
}) => {
  const { t } = useTranslation('study');
  const { error, saved, busy } = editor;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {saved && !dirty && <p role="status">{t('clozePilot.editSaved')}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={disabled} className="app-button-primary">
          {t(busy ? 'editor.saving' : 'editor.save')}
        </button>
        {cancel && (
          <button type="button" disabled={busy} className="app-button-secondary" onClick={cancel}>
            {t('editor.cancel')}
          </button>
        )}
      </div>
    </>
  );
};

const ExampleForm = ({ editor, onClose }: { editor: Editor; onClose?: () => void }) => {
  const { t } = useTranslation('study');
  const { context, generation, submit } = editor;
  const { fields, update, text, setText, content, locked, dirty, canSave } = useExampleForm(editor);
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (content && canSave) submit(content);
      }}
    >
      <fieldset className="min-w-0 space-y-3" disabled={locked}>
        <label className="block space-y-1" htmlFor="example-sentence">
          <span>{t('clozeContexts.sentence')}</span>
          <textarea
            id="example-sentence"
            className={fieldClass}
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-invalid={!content}
            aria-describedby="example-sentence-help"
          />
        </label>
        <p id="example-sentence-help" className="text-sm">
          {t('form.brackets')}
        </p>
        <ExampleFields fields={fields} update={update} />
        <ClozeContextSpeechSettings
          content={content ?? fields}
          onChange={update}
          onGenerate={(_, kind) => content && submit(content, kind)}
          generationBusy={!content || locked}
        />
        <ExampleRecording content={content} target={context.targetId} locked={locked} />
      </fieldset>
      <GenerationFeedback generation={generation} />
      <ExampleActions editor={editor} dirty={dirty} disabled={!canSave} cancel={onClose} />
    </form>
  );
};

const ClozeExampleEditor = ({ initialContext, onClose, onSaved }: Props) => {
  const editor = useClozeExampleEditor(initialContext, onSaved);
  const title = useRef<HTMLHeadingElement>(null);
  const { t } = useTranslation('study');
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <section className="study-card-editor space-y-4">
      <h1 ref={title} tabIndex={-1} className="text-2xl font-semibold outline-none">
        {t('editor.title')}
      </h1>
      <ExampleForm key={editor.context.editorVersion} editor={editor} onClose={onClose} />
    </section>
  );
};

export default ClozeExampleEditor;
