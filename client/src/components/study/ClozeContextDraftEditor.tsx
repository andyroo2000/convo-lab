import type { ClozeContext, ClozeContextContent } from '../../lib/clozeContextApi';
import type { ClozeGenerationKind } from '../../lib/clozeGenerationApi';
import useClozeGeneration from '../../hooks/useClozeGeneration';
import ClozeContextForm from './ClozeContextForm';
import ClozeContextGenerationStatus from './ClozeContextGenerationStatus';

interface Props {
  context: ClozeContext;
  busy: boolean;
  dirty: boolean;
  onDirty: (dirty: boolean) => void;
  onSave: (content: ClozeContextContent) => Promise<ClozeContext | null>;
  onPreview: (content: ClozeContextContent) => void;
  onReload: () => Promise<boolean>;
}

const ClozeContextDraftEditor = ({
  context,
  busy,
  dirty,
  onDirty,
  onSave,
  onPreview,
  onReload,
}: Props) => {
  const generation = useClozeGeneration(context.targetId, context.id);
  const generate = async (content: ClozeContextContent, kind: ClozeGenerationKind) => {
    const saved = await onSave(content);
    if (saved) generation.start(saved.editorVersion, kind);
  };
  return (
    <>
      <ClozeContextForm
        key={context.editorVersion}
        context={context}
        busy={busy}
        onDirty={onDirty}
        onSave={onSave}
        onPreview={onPreview}
        onGenerate={generate}
        generationBusy={Boolean(generation.request)}
      />
      <ClozeContextGenerationStatus
        state={generation}
        dirty={dirty}
        onLoad={async () => {
          if (await onReload()) generation.clear();
        }}
      />
    </>
  );
};
export default ClozeContextDraftEditor;
