import { useState, useEffect } from 'react';
import { getDeletionPreview } from './journalApi';

type Check = { id: string; version: number; revision?: string; message: string };
function currentCheck(check: Check | undefined, id?: string, version = 0) {
  if (!version) return { ready: true, message: '', revision: undefined };
  if (check?.id === id && check?.version === version)
    return { ...check, ready: Boolean(check.revision) };
  return { ready: false, message: 'Checking the conversation…', revision: undefined };
}

function validRevision(version: number, data: Awaited<ReturnType<typeof getDeletionPreview>>) {
  return data.version === version && /^[a-f0-9]{64}$/.test(data.revision);
}

export default function useDeletionPreview(id?: string, version = 0) {
  const [check, setCheck] = useState<Check>();
  useEffect(() => {
    setCheck(undefined);
    if (!id || !version) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    getDeletionPreview({ id, signal })
      .then((data) => {
        if (signal.aborted) return;
        if (!validRevision(version, data)) throw new Error();
        setCheck({
          id,
          version,
          revision: data.revision,
          message: `Replies: ${data.replyCount} · Practice: ${data.practiceCount}`,
        });
      })
      .catch(() => {
        if (!signal.aborted)
          setCheck({
            id,
            version,
            message:
              'Could not verify the latest writing. Cancel and reopen the entry before deleting.',
          });
      });
    return () => controller.abort();
  }, [id, version]);
  return currentCheck(check, id, version);
}
