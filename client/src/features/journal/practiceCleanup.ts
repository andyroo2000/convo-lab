const pendingPrefix = 'convolab:journal-account-deletion:';
// A restored tab may have missed both storage events. Keep only the deleted
// account ID until site data is cleared, never a draft or session identifier.
export const deletedPrefix = 'convolab:journal-deleted:';

export function clearPractice(ownerId: string) {
  const prefix = `convolab:journal-practice:${ownerId}:`;
  Object.keys(sessionStorage)
    .filter((key) => key.startsWith(prefix))
    .forEach((key) => sessionStorage.removeItem(key));
}

export function observeAccountDeletion(ownerId: string | undefined, signOut: () => Promise<void>) {
  const cleanup = (deleted: string) => {
    if (ownerId === deleted)
      signOut().catch(() => console.warn('Could not finish local sign-out.'));
    try {
      clearPractice(deleted);
    } catch {
      console.warn('Practice storage unavailable. Close this tab to clear its session.');
    }
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(pendingPrefix) && event.newValue === 'pending')
      cleanup(event.key.slice(pendingPrefix.length));
  };
  const restore = () => {
    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith(deletedPrefix) && localStorage.getItem(key) === '1')
        .forEach((key) => cleanup(key.slice(deletedPrefix.length)));
    } catch {
      console.warn('Could not check for account deletion. Close this tab to clear practice data.');
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', restore);
  restore();
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', restore);
  };
}
