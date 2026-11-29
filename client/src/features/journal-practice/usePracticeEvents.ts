import { useEffect, useReducer } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { PracticeSession } from './types';

function isStillPending(session: PracticeSession | undefined, version: number) {
  return session?.busy && session.version === version;
}

function openStream(
  id: string,
  version: number,
  handlers: Record<'changed' | 'retry' | 'timeout', () => void>
) {
  if (typeof EventSource === 'undefined') {
    handlers.retry();
    return undefined;
  }
  const stream = new EventSource(
    `/api/journal/practice/${encodeURIComponent(id)}/events?version=${version}`
  );
  stream.onmessage = (event) => {
    stream.close();
    const result: unknown = event.data;
    if (result === 'changed' || result === 'timeout') handlers[result]();
    else handlers.retry();
  };
  stream.onerror = () => {
    stream.close();
    handlers.retry();
  };
  return stream;
}

/** Listen while a turn is pending. The authenticated session API remains the source of truth. */
export default function usePracticeEvents(owner: string, id: string, version?: number) {
  const client = useQueryClient();
  const [connection, reconnect] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (version === undefined) return undefined;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const queryKey = ['journal-practice', owner, id];
    const refresh = async () => {
      if (!active) return;
      try {
        await client.invalidateQueries({ queryKey, exact: true }, { throwOnError: true });
        const latest = client.getQueryData<PracticeSession>(queryKey);
        if (active && isStillPending(latest, version)) reconnect();
      } catch {
        if (active) timer = setTimeout(refresh, 4000);
      }
    };
    const source = openStream(id, version, {
      changed: refresh,
      timeout: reconnect,
      retry: () => {
        clearTimeout(timer);
        timer = setTimeout(refresh, 4000);
      },
    });
    return () => {
      active = false;
      source?.close();
      clearTimeout(timer);
    };
  }, [client, connection, id, owner, version]);
}
