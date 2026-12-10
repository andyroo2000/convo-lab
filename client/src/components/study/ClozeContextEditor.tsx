import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ulid } from 'ulid';
import type { StudyCardSummary } from '@languageflow/shared/src/types';
import useClozeContexts from '../../hooks/useClozeContexts';
import type {
  ClozeContext,
  ClozeContextAction,
  ClozeContextChange,
  ClozeContextContent,
} from '../../lib/clozeContextApi';
import ClozeContextDraftEditor from './ClozeContextDraftEditor';
import ClozeContextCardPicker from './ClozeContextCardPicker';
import ClozeContextPreview from './ClozeContextPreview';
import ClozeContextPublication from './ClozeContextPublication';
import useClozePlayback from '../../hooks/useClozePlayback';
import StudyAudioExposureContext from './studyAudioExposureContext';

function newContext(targetId: string): ClozeContext {
  return {
    id: ulid().toLowerCase(),
    targetId,
    revision: 0,
    editorVersion: 0,
    draft: { sentence: '' },
    published: null,
    disabledAt: null,
    removedAt: null,
  };
}

const ClozeContextEditor = ({
  targetId,
  initialContext,
}: {
  targetId: string;
  initialContext?: ClozeContext;
}) => {
  const { t } = useTranslation('study');
  const { workspace, busy, error, reload, change } = useClozeContexts(targetId);
  const { enqueueActivity, flush } = useClozePlayback();
  const recordExposure = useCallback(
    (kind: 'audio' | 'preview') => {
      enqueueActivity({ targetId, kind });
      flush().catch(() => {});
    },
    [enqueueActivity, flush, targetId]
  );
  const recordAudio = useCallback(() => recordExposure('audio'), [recordExposure]);
  const [selected, setSelected] = useState<ClozeContext>(
    () => initialContext ?? newContext(targetId)
  );
  const [preview, setPreview] = useState<ClozeContextContent | null>(null);
  const [copying, setCopying] = useState(false);
  const [dirty, setDirty] = useState(false);
  const previewIdentity = useRef({ key: '', id: '' });
  const choose = (context: ClozeContext) => {
    setSelected(context);
    setPreview(null);
    setCopying(false);
    setDirty(false);
  };
  const recordPreview = async (context: ClozeContext) => {
    const key = `${context.id}:${context.editorVersion}`;
    if (previewIdentity.current.key !== key)
      previewIdentity.current = { key, id: ulid().toLowerCase() };
    const result = await change(context.id, {
      action: 'preview',
      expectedVersion: context.editorVersion,
      previewId: previewIdentity.current.id,
    });
    if (result) previewIdentity.current.key = '';
    return result;
  };
  const selectContext = async (context: ClozeContext) => {
    if (context.revision === 0 && context.editorVersion === 0) {
      choose(context);
      return;
    }
    const result = await recordPreview(context);
    if (result) choose(result);
  };
  const save = async (content: ClozeContextContent) => {
    if (selected.editorVersion > 0 && JSON.stringify(content) === JSON.stringify(selected.draft))
      return selected;
    const context = await change(selected.id, {
      action: 'save',
      expectedVersion: selected.editorVersion,
      content,
    });
    if (context) setSelected(context);
    return context;
  };
  const act = async (action: ClozeContextAction, options: Partial<ClozeContextChange> = {}) => {
    const context = await change(selected.id, {
      ...options,
      action,
      expectedVersion: selected.editorVersion,
    });
    if (context) choose(context);
    return Boolean(context);
  };
  const showPreview = async (content: ClozeContextContent) => {
    const context = await save(content);
    if (!context) return;
    const result = await recordPreview(context);
    if (result) setPreview(result.draft ?? result.published);
  };
  const copy = async (card: StudyCardSummary, audioMatches: boolean) => {
    const context = await change(selected.id, {
      action: 'copy',
      expectedVersion: selected.editorVersion,
      sourceCardId: card.syncId ?? card.id,
      sourceRevision: card.revision ?? 0,
      sameSenseConfirmed: true,
      audioMatchesConfirmed: audioMatches,
    });
    if (context) choose(context);
  };
  const reloadSelected = async () => {
    const result = await reload();
    const current = result?.contexts.find((context) => context.id === selected.id);
    if (!current) return false;
    choose(current);
    return true;
  };

  return (
    <StudyAudioExposureContext.Provider value={recordAudio}>
      <section className="space-y-5">
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="app-button-secondary"
              disabled={busy || dirty}
              onClick={reloadSelected}
            >
              {t('clozeContexts.reload')}
            </button>
          </div>
        )}
        {workspace && (
          <>
            <h2 className="text-xl font-semibold">
              {workspace.target.label} — {workspace.target.sense}
            </h2>
            <p>{t('clozeContexts.description')}</p>
            <div className="flex flex-wrap gap-2">
              {workspace.contexts
                .filter((context) => !context.removedAt)
                .map((context, index) => (
                  <button
                    key={context.id}
                    type="button"
                    disabled={busy || dirty}
                    className="app-button-secondary"
                    aria-pressed={selected.id === context.id}
                    onClick={() => selectContext(context)}
                  >
                    {t('clozeContexts.example', { number: index + 1 })}
                    {context.disabledAt ? ` (${t('clozeContexts.disabled')})` : ''}
                  </button>
                ))}
              <button
                type="button"
                disabled={busy || dirty}
                className="app-button-secondary"
                onClick={() => selectContext(newContext(targetId))}
              >
                {t('clozeContexts.add')}
              </button>
            </div>
            <ClozeContextDraftEditor
              key={selected.id}
              context={selected}
              busy={busy}
              onSave={save}
              onPreview={showPreview}
              onDirty={setDirty}
              dirty={dirty}
              onReload={reloadSelected}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || dirty}
                className="app-button-secondary"
                onClick={() => setCopying(!copying)}
              >
                {t('clozeContexts.useExisting')}
              </button>
              {(selected.editorVersion > 0 || selected.revision > 0) && (
                <>
                  {selected.draft && (
                    <ClozeContextPublication
                      key={`${selected.id}:${selected.editorVersion}`}
                      context={selected}
                      busy={busy || dirty}
                      onPublish={(options) => act('publish', options)}
                    />
                  )}
                  {selected.revision > 0 && (
                    <button
                      type="button"
                      disabled={busy || dirty}
                      className="app-button-secondary"
                      onClick={() => act(selected.disabledAt ? 'enable' : 'disable')}
                    >
                      {t(selected.disabledAt ? 'clozeContexts.enable' : 'clozeContexts.disable')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy || dirty}
                    className="app-button-secondary"
                    onClick={() => act('remove')}
                  >
                    {t('clozeContexts.remove')}
                  </button>
                </>
              )}
            </div>
            {copying && (
              <ClozeContextCardPicker
                busy={busy || dirty}
                onCopy={copy}
                onPreview={() => recordExposure('preview')}
              />
            )}
            {preview && (
              <ClozeContextPreview
                key={previewIdentity.current.id}
                content={preview}
                onReveal={() => recordExposure('preview')}
              />
            )}
          </>
        )}
      </section>
    </StudyAudioExposureContext.Provider>
  );
};

export default ClozeContextEditor;
