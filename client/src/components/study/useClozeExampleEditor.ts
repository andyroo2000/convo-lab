import { useEffect, useRef, useState } from 'react';
import { exampleContent, markBlank } from './clozeExampleSentence';
import useClozeGeneration from '../../hooks/useClozeGeneration';
import {
  changeClozeContext,
  type ClozeContext,
  type ClozeContextContent,
} from '../../lib/clozeContextApi';
import type { ClozeGenerationKind } from '../../lib/clozeGenerationApi';

function editableContent(context: ClozeContext) {
  return context.draft ?? context.published ?? { sentence: '' };
}

async function saveChanges(context: ClozeContext, content: ClozeContextContent) {
  if (JSON.stringify(content) === JSON.stringify(editableContent(context))) return context;
  const result = await changeClozeContext(context.targetId, context.id, {
    action: 'save',
    expectedVersion: context.editorVersion,
    content,
  });
  return result.context;
}

export default function useClozeExampleEditor(initialContext: ClozeContext, onSaved?: () => void) {
  const [context, setContext] = useState(initialContext);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const pending = useRef(false);
  const generation = useClozeGeneration(context.targetId, context.id);

  useEffect(() => {
    const ready = generation.readyContext;
    if (!ready) return;
    if (ready.editorVersion > context.editorVersion) setContext(ready);
    generation.clear();
  }, [generation, context.editorVersion]);

  const submit = async (content: ClozeContextContent, kind?: ClozeGenerationKind) => {
    if (pending.current || generation.request) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const latest = await saveChanges(context, content);
      setContext(latest);
      if (kind) {
        generation.start(latest.editorVersion, kind);
        return;
      }
      if (latest.draft) {
        const result = await changeClozeContext(latest.targetId, latest.id, {
          action: 'publish',
          expectedVersion: latest.editorVersion,
        });
        setContext(result.context);
      }
      setSaved(true);
      onSaved?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return { context, error, busy, saved, submit, generation };
}

type Editor = ReturnType<typeof useClozeExampleEditor>;
function completeExample(content: ClozeContextContent | null) {
  if (!content?.audio_asset_id) return false;
  return Boolean(content.reading?.trim() && content.translation?.trim());
}

export function useExampleForm(editor: Editor) {
  const { context, busy, generation } = editor;
  const original = editableContent(context);
  const [fields, update] = useState(original);
  const [text, setText] = useState(() => markBlank(original));
  const content = exampleContent(original, fields, text);
  const locked = busy || Boolean(generation.request);
  const dirty = fields !== original || text !== markBlank(original);
  const complete = completeExample(content);
  const canSave = !locked && complete && Boolean(dirty || context.draft);
  return { fields, update, text, setText, content, locked, dirty, canSave };
}
