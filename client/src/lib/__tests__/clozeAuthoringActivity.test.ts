import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClozeAuthoringActivity from '../clozeAuthoringActivity';
import ClozePlaybackQueue from '../clozePlaybackQueue';
import { requestJson } from '../apiClient';

vi.mock('../apiClient', () => ({ requestJson: vi.fn() }));
beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  vi.mocked(requestJson).mockImplementation(async (url) => ({
    activityId: String(url).split('/').at(-1),
    target: { id: 'target' },
  }));
});

function queue() {
  const value = new ClozePlaybackQueue();
  value.setOwner('1');
  return value;
}

describe('authoring exposure receipts', () => {
  it('persists actual playback time before uploading and retries the same receipt', async () => {
    const value = queue();
    const before = Date.now();
    value.enqueueActivity('1', { targetId: 'target', kind: 'audio' });
    const storage = new ClozeAuthoringActivity('1');
    const [saved] = storage.pending();
    expect(Date.parse(saved.occurredAt)).toBeGreaterThanOrEqual(before);
    vi.mocked(requestJson).mockRejectedValueOnce(new Error('Lost response'));
    await expect(value.flush('1')).rejects.toThrow('Lost response');
    expect(storage.pending()).toEqual([saved]);
    await queue().flush('1');
    const requests = vi.mocked(requestJson).mock.calls;
    expect(requests[0]).toEqual(requests[1]);
    expect(JSON.parse(String(requests[1][1]?.body))).toEqual({
      kind: 'audio',
      occurredAt: saved.occurredAt,
    });
    expect(storage.pending()).toEqual([]);
  });

  it('does not record prefetch and keeps every deliberate replay separate', () => {
    const value = queue();
    expect(new ClozeAuthoringActivity('1').pending()).toEqual([]);
    value.enqueueActivity('1', { targetId: 'target', kind: 'audio' });
    value.enqueueActivity('1', { targetId: 'target', kind: 'audio' });
    const saved = new ClozeAuthoringActivity('1').pending();
    expect(saved).toHaveLength(2);
    expect(saved[0].id).not.toBe(saved[1].id);
    expect(new ClozeAuthoringActivity('2').pending()).toEqual([]);
  });

  it('retains exposure when the acknowledgement belongs to another event', async () => {
    const value = queue();
    value.enqueueActivity('1', { targetId: 'target', kind: 'preview' });
    vi.mocked(requestJson).mockResolvedValue({ activityId: 'wrong', target: { id: 'target' } });
    await expect(value.flush('1')).rejects.toThrow('acknowledgement');
    expect(new ClozeAuthoringActivity('1').pending()).toHaveLength(1);
  });

  it('does not acknowledge the previous account after a switch during upload', async () => {
    const value = queue();
    value.enqueueActivity('1', { targetId: 'target', kind: 'audio' });
    const [saved] = new ClozeAuthoringActivity('1').pending();
    let release: (() => void) | undefined;
    vi.mocked(requestJson).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ activityId: saved.id, target: { id: 'target' } });
        })
    );
    const upload = value.flush('1');
    value.setOwner('2');
    release?.();
    await expect(upload).rejects.toThrow('account changed');
    expect(new ClozeAuthoringActivity('1').pending()).toEqual([saved]);
  });

  it('fails closed on damaged storage before any network request', async () => {
    localStorage.setItem('cloze-authoring:1:broken', '{');
    await expect(queue().flush('1')).rejects.toThrow();
    expect(requestJson).not.toHaveBeenCalled();
    expect(localStorage.getItem('cloze-authoring:1:broken')).toBe('{');
  });

  it('fails synchronously if the durable write cannot complete', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('Storage full');
    });
    expect(() => queue().enqueueActivity('1', { targetId: 'target', kind: 'audio' })).toThrow(
      'Storage full'
    );
    expect(requestJson).not.toHaveBeenCalled();
  });
});
