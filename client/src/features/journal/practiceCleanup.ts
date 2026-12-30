const pendingPrefix = 'convolab:journal-account-deletion:';
export function clearPractice(ownerId: string) {
  const prefix = `convolab:journal-practice:${ownerId}:`;
  Object.keys(sessionStorage)
    .filter((key) => key.startsWith(prefix))
    .forEach((key) => sessionStorage.removeItem(key));
}

export function observeAccountDeletion(ownerId: string | undefined, signOut: () => Promise<void>) {
  const cleanup = (event: StorageEvent) => {
    if (!event.key?.startsWith(pendingPrefix) || event.newValue !== 'pending') return;
    const deleted = event.key.slice(pendingPrefix.length);
    if (ownerId === deleted)
      signOut().catch(() => console.warn('Could not finish local sign-out.'));
    try {
      clearPractice(deleted);
    } catch {
      console.warn('Practice storage unavailable. Close this tab to clear its session.');
    }
  };
  window.addEventListener('storage', cleanup);
  return () => window.removeEventListener('storage', cleanup);
}
