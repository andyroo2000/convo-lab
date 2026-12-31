import { beforeEach, expect, it, vi } from 'vitest';
import { JournalDraftStore, newJournalDraft } from '../journalDrafts';
import { observeAccountDeletion } from '../practiceCleanup';
import {
  removeDeletedAccountJournal,
  removeJournalDeviceData,
  retryJournalDeviceCleanup,
} from '../journalDeviceCleanup';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it('deletes one entry and its answers while preserving other writing', () => {
  localStorage.setItem('convolab:journal:v1:1:entry', 'draft');
  localStorage.setItem('convolab:journal-answer:1:entry:analysis', 'answer');
  localStorage.setItem('convolab:journal:v1:1:entry2', 'other entry');
  localStorage.setItem('convolab:journal:v1:11:entry', 'other user');
  removeJournalDeviceData('1', 'entry');
  expect(localStorage.length).toBe(2);
  expect(localStorage.getItem('convolab:journal:v1:1:entry2')).toBe('other entry');
  expect(localStorage.getItem('convolab:journal:v1:11:entry')).toBe('other user');
});

it('removes all writing only for the confirmed deleted account', () => {
  localStorage.setItem('convolab:journal:v1:1:entry', 'draft');
  localStorage.setItem('convolab:journal-answer:1:entry:analysis', 'answer');
  localStorage.setItem('convolab:journal-answer:11:entry:analysis', 'other user');
  removeDeletedAccountJournal('1');
  expect(localStorage.getItem('convolab:journal:v1:1:entry')).toBeNull();
  expect(localStorage.getItem('convolab:journal-answer:1:entry:analysis')).toBeNull();
  expect(localStorage.getItem('convolab:journal-answer:11:entry:analysis')).toBe('other user');
});

it('retains a cleanup marker after failure and retries it on a later session', () => {
  localStorage.setItem('convolab:journal:v1:1:entry', 'draft');
  const failure = vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => {
    throw new Error('Storage unavailable');
  });
  expect(() => removeDeletedAccountJournal('1')).toThrow();
  failure.mockRestore();
  expect(localStorage.getItem('convolab:journal-account-deletion:1')).toBe('pending');
  retryJournalDeviceCleanup();
  expect(Object.keys(localStorage)).toEqual(['convolab:journal-deleted:1']);
});

it('removes drafts written through the real draft store', () => {
  const store = new JournalDraftStore('owner with spaces');
  const draft = newJournalDraft();
  store.put(draft);
  removeJournalDeviceData('owner with spaces', draft.id);
  expect(store.get(draft.id)).toBeNull();
});

it('still removes private writing when quota prevents adding a cleanup marker', () => {
  localStorage.setItem('convolab:journal:v1:1:entry', 'private draft');
  const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Full', 'QuotaExceededError');
  });
  removeDeletedAccountJournal('1');
  quota.mockRestore();
  expect(Object.keys(localStorage)).toEqual(['convolab:journal-deleted:1']);
});

it('removes practice messages and pending work in both the deleting tab and sibling tabs', () => {
  const prefix = 'convolab:journal-practice:1:session:';
  const other = 'convolab:journal-practice:11:session:pending';
  sessionStorage.setItem(other, 'other');
  sessionStorage.setItem(`${prefix}pending`, 'answer');
  removeDeletedAccountJournal('1');
  expect(sessionStorage.getItem(`${prefix}pending`)).toBeNull();
  localStorage.clear();
  const logout = vi.fn().mockResolvedValue(undefined);
  const stop = observeAccountDeletion('1', logout);
  sessionStorage.setItem(`${prefix}0:q:false`, 'draft');
  window.dispatchEvent(
    new StorageEvent('storage', { key: 'convolab:journal-account-deletion:1', newValue: 'pending' })
  );
  stop();
  expect(logout).toHaveBeenCalledOnce();
  expect(sessionStorage.getItem(`${prefix}0:q:false`)).toBeNull();
  expect(sessionStorage.getItem(other)).toBe('other');
});

it('clears a restored tab that missed deletion without signing out another account', () => {
  removeDeletedAccountJournal('7');
  const lost = 'convolab:journal-practice:7:session:pending';
  const keep = 'convolab:journal-practice:77:session:pending';
  sessionStorage.setItem(lost, 'reply');
  sessionStorage.setItem(keep, 'other');
  const logout = vi.fn().mockResolvedValue(undefined);
  const stop = observeAccountDeletion('77', logout);
  try {
    expect(sessionStorage.getItem(lost)).toBeNull();
    expect(sessionStorage.getItem(keep)).toBe('other');
    expect(logout).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});

it('rechecks a suspended page on return even when it missed the storage event', () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  const stop = observeAccountDeletion('7', logout);
  const key = 'convolab:journal-practice:7:session:0:q:false';
  try {
    removeDeletedAccountJournal('7');
    sessionStorage.setItem(key, 'restored');
    window.dispatchEvent(new Event('pageshow'));
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(logout).toHaveBeenCalledOnce();
  } finally {
    stop();
  }
});

it('keeps the pending marker if recording a completed deletion fails', () => {
  const key = 'convolab:journal-account-deletion:7';
  const write = Storage.prototype.setItem;
  const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function writeWithQuota(
    this: Storage,
    name,
    value
  ) {
    if (name === 'convolab:journal-deleted:7') throw new DOMException('Full', 'QuotaExceededError');
    write.call(this, name, value);
  });
  try {
    expect(() => removeDeletedAccountJournal('7')).toThrow('Full');
    expect(localStorage.getItem(key)).toBe('pending');
  } finally {
    quota.mockRestore();
  }
  retryJournalDeviceCleanup();
  expect(localStorage.getItem(key)).toBeNull();
  expect(localStorage.getItem('convolab:journal-deleted:7')).toBe('1');
});

it('clears restored practice data before sign-in without calling sign-out', () => {
  removeDeletedAccountJournal('7');
  const key = 'convolab:journal-practice:7:session:pending';
  sessionStorage.setItem(key, 'restored');
  const logout = vi.fn().mockResolvedValue(undefined);
  const stop = observeAccountDeletion(undefined, logout);
  try {
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(logout).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});
