import { useEffect, useState, type ReactNode } from 'react';

// Hold the lock before reading the device copy or starting the outbox. A
// crashed tab releases its Web Lock without leaving a stale storage lease.
const JournalWriter = ({ ownerId, children }: { ownerId: string; children: ReactNode }) => {
  const [writer, setWriter] = useState<string>();
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function acquire() {
      await navigator.locks.request(`journal-writer:${ownerId}`, { signal }, async () => {
        if (signal.aborted) return;
        setWriter(ownerId);
        await new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve(), { once: true });
        });
      });
    }
    acquire().catch(() => {
      if (!signal.aborted) setUnavailable(true);
    });
    return () => controller.abort();
  }, [ownerId]);

  if (unavailable)
    return (
      <p role="alert">
        Journal needs browser tab locking to protect your writing. Open this page in an up-to-date
        browser over HTTPS.
      </p>
    );
  if (writer !== ownerId)
    return (
      <p role="status">
        Waiting for Journal. If it’s open in another tab, close that tab to continue here.
      </p>
    );
  return children;
};
export default JournalWriter;
