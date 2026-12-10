import { beforeEach, expect, it, vi } from 'vitest';
import { changeClozeContext, type ClozeContext } from '../clozeContextApi';
import { getClozeGeneration } from '../clozeGenerationApi';
import { publishQuizAudio, saveQuizVoice } from '../clozeQuizAudio';
import { baseCard } from '../../components/study/__tests__/studyCardPreviewFixtures';

vi.mock('../clozeContextApi');
vi.mock('../clozeGenerationApi');
beforeEach(() => vi.resetAllMocks());

const context: ClozeContext = {
  targetId: 'target',
  id: 'example',
  published: { sentence: '会社', voice_id: 'original' },
  draft: null,
  editorVersion: 4,
  revision: 1,
  disabledAt: null,
  removedAt: null,
};
const attempt = {
  id: 'attempt',
  contextId: context.id,
  status: 'revealed' as const,
  card: baseCard,
};
const request = { id: 'generation', kind: 'speech' as const, expectedVersion: 4 };
const generation = { ...request, status: 'ready' as const, contextId: context.id, error: null };

it('saves the chosen voice on the displayed example before requesting speech', async () => {
  const saved = { ...context, editorVersion: 5 };
  vi.mocked(changeClozeContext).mockResolvedValue({ context: saved });
  expect(await saveQuizVoice(context, 'alternate')).toEqual(saved);
  expect(changeClozeContext).toHaveBeenCalledWith('target', 'example', {
    action: 'save',
    expectedVersion: 4,
    content: { ...context.published, voice_id: 'alternate' },
  });
});

it('clears an assigned voice when the learner requests random audio', async () => {
  vi.mocked(changeClozeContext).mockResolvedValue({ context });
  await saveQuizVoice(context, '');
  expect(changeClozeContext).toHaveBeenCalledWith('target', 'example', {
    action: 'save',
    expectedVersion: 4,
    content: { ...context.published, voice_id: null },
  });
});

it.each([
  { editorVersion: 6, draft: null },
  { editorVersion: 5, draft: { sentence: '別の例文' } },
])('preserves concurrent edits when applying generated audio', async (edits) => {
  vi.mocked(getClozeGeneration).mockResolvedValue({
    generation,
    context: { ...context, ...edits },
  });
  expect(await publishQuizAudio(context, request, attempt)).toBeNull();
  expect(changeClozeContext).not.toHaveBeenCalled();
});
