import { changeClozeContext, getClozeContexts, type ClozeContext } from './clozeContextApi';
import { getClozeGeneration, type ClozeGenerationRequest } from './clozeGenerationApi';
import type { ClozePilotAttempt } from './clozePilotApi';

function matchesReview(context: ClozeContext, attempt: ClozePilotAttempt) {
  const { answer } = attempt.card;
  return (
    !context.disabledAt &&
    !context.removedAt &&
    context.published?.sentence === (answer.restoredText || answer.expression)
  );
}

// A retry may find a saved voice change or generated audio. Other draft edits belong in the editor.
function hasOtherEdits({ published, draft }: ClozeContext) {
  if (!draft || !published) return false;
  const audioFields = ['voice_id', 'audio_asset_id', 'audio_text', 'audio_source'];
  const fields = new Set([...Object.keys(published), ...Object.keys(draft)]);
  return [...fields]
    .filter((key) => !audioFields.includes(key))
    .some((key) => {
      const field = key as keyof typeof draft;
      return JSON.stringify(draft[field] ?? null) !== JSON.stringify(published[field] ?? null);
    });
}

function editable(context: ClozeContext | undefined, attempt: ClozePilotAttempt) {
  if (!context || hasOtherEdits(context)) return false;
  return matchesReview(context, attempt);
}

export async function loadQuizContext(
  target: string,
  contextId: string,
  attempt: ClozePilotAttempt
) {
  const { contexts } = await getClozeContexts(target);
  const context = contexts.find((item) => item.id === contextId);
  return editable(context, attempt) ? context : null;
}

export async function saveQuizVoice(context: ClozeContext, voice: string) {
  const content = context.draft ?? context.published;
  if (!content || voice === (content.voice_id ?? '')) return context;
  const result = await changeClozeContext(context.targetId, context.id, {
    action: 'save',
    expectedVersion: context.editorVersion,
    content: { ...content, voice_id: voice || null },
  });
  return result.context;
}

export async function publishQuizAudio(
  context: ClozeContext,
  request: ClozeGenerationRequest,
  attempt: ClozePilotAttempt
) {
  const { targetId, id } = context;
  const result = await getClozeGeneration(targetId, id, request.id);
  if (result.generation.kind !== 'speech' || result.generation.status !== 'ready') return null;
  if (result.context.editorVersion !== request.expectedVersion + 1) return null;
  if (!editable(result.context, attempt)) return null;
  const updated = await changeClozeContext(targetId, id, {
    action: 'publish',
    expectedVersion: result.context.editorVersion,
  });
  return updated.context.bundle?.answer?.answerAudio;
}
