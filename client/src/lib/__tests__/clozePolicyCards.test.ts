import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '../apiClient';
import { beginClozeActivity } from '../clozeActivityApi';
import loadClozePolicyCards from '../clozePolicyCards';
import { baseCard } from '../../components/study/__tests__/studyCardPreviewFixtures';

vi.mock('../apiClient', () => ({ requestJson: vi.fn() }));
vi.mock('../clozeActivityApi', () => ({ beginClozeActivity: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
});

describe('Sibling detail previews', () => {
  it('batches the family and acknowledges one preview before exposing text', async () => {
    const ids = Array.from({ length: 61 }, (_, index) => `card-${index}`);
    vi.mocked(requestJson).mockImplementation(async (_url, options) => ({
      cards: JSON.parse(String(options?.body)).ids.map((id: string) => ({
        ...baseCard,
        id: `legacy-${id}`,
        syncId: id,
      })),
    }));
    await expect(loadClozePolicyCards('word', ids, 'receipt')).resolves.toHaveLength(61);
    expect(requestJson).toHaveBeenCalledTimes(2);
    expect(beginClozeActivity).toHaveBeenCalledExactlyOnceWith('word', 'receipt', {
      kind: 'preview',
    });
    expect(vi.mocked(beginClozeActivity).mock.invocationCallOrder[0]).toBeGreaterThan(
      vi.mocked(requestJson).mock.invocationCallOrder[1]
    );
  });

  it('fails closed when members disappear or exposure is not acknowledged', async () => {
    vi.mocked(requestJson).mockResolvedValue({ cards: [] });
    await expect(loadClozePolicyCards('word', ['card'], 'receipt')).rejects.toThrow(
      'Some cards changed'
    );
    expect(beginClozeActivity).not.toHaveBeenCalled();
    vi.mocked(requestJson).mockResolvedValue({ cards: [{ ...baseCard, id: 'card' }] });
    vi.mocked(beginClozeActivity).mockRejectedValueOnce(new Error('Offline'));
    await expect(loadClozePolicyCards('word', ['card'], 'receipt')).rejects.toThrow('Offline');
  });
});
