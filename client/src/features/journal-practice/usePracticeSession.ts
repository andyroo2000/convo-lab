import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { JsonRequestError } from '../../lib/apiClient';
import usePracticeEvents from './usePracticeEvents';
import continuePractice, { type Conversation } from './practiceHistory';
import { getPractice, retryPractice, sendPractice } from './practiceApi';
import {
  clearRetriedDraft,
  draftStep,
  readPracticeDraft,
  savePracticeDraft,
} from './practiceDraft';
import type { PracticeAction, PracticeRequest, PracticeSession } from './types';

// The step is stored only on this device. The server requires the exact original
// request on replay, even if the user has reopened a newer session version.
type PendingRequest = PracticeRequest & { messageStep?: string; answerStep?: string };

function rememberStep(session: PracticeSession, input: PracticeRequest): PendingRequest {
  if (input.action === 'message') return { ...input, messageStep: draftStep(session, true) };
  if (input.action === 'answer') return { ...input, answerStep: draftStep(session, false) };
  return input;
}

// A restart reuses the session ID and question IDs, including question-0.
// Clear only this session's old point drafts and leave pending requests alone.
function clearRestartedDrafts(prefix: string) {
  try {
    Object.keys(sessionStorage).forEach((key) => {
      if (key.startsWith(prefix) && /^\d+:/.test(key.slice(prefix.length))) {
        sessionStorage.removeItem(key);
      }
    });
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
}

export default function usePracticeSession(ownerId: string, id: string) {
  const client = useQueryClient();
  const queryKey = ['journal-practice', ownerId, id];
  const prefix = `convolab:journal-practice:${ownerId}:${id}:`;
  const storageKey = `${prefix}pending`;
  const pending = useRef(readPracticeDraft<PendingRequest | null>(storageKey, null));
  const [sending, setSending] = useState(false);
  const [replayedAnswer, setReplayedAnswer] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const response = await getPractice(id, signal);
      return continuePractice(client.getQueryData<Conversation>(queryKey), response);
    },
    retry: false,
  });
  const session = query.data;
  usePracticeEvents(ownerId, id, session?.busy ? session.version : undefined);
  const remember = (input: PendingRequest | null) => {
    pending.current = input;
    savePracticeDraft(storageKey, input);
  };
  async function run(work: () => Promise<PracticeSession>) {
    setSending(true);
    setError(null);
    try {
      const result = await work();
      if (pending.current?.action === 'restart') clearRestartedDrafts(prefix);
      client.setQueryData<Conversation>(queryKey, (current) => continuePractice(current, result));
      remember(null);
      return result;
    } catch (failure) {
      if (failure instanceof JsonRequestError && [409, 422].includes(failure.status)) {
        remember(null);
        await query.refetch();
      }
      setError(
        failure instanceof Error ? failure.message : 'Could not reach your tutor. Please retry.'
      );
      return null;
    } finally {
      setSending(false);
    }
  }
  async function send(action: PracticeAction, extra: { text?: string; topicIds?: string[] } = {}) {
    if (!session) return null;
    if (sending || session.busy) return null;
    if (pending.current) return null;
    const input = {
      action,
      ...extra,
      requestId: crypto.randomUUID(),
      expectedVersion: session.version,
    };
    remember(rememberStep(session, input));
    return run(() => sendPractice(id, input));
  }
  async function replay(input: PendingRequest, onMessageSent?: () => void) {
    const { messageStep, answerStep, ...request } = input;
    const result = await sendPractice(id, request);
    if (request.action === 'answer' && answerStep) {
      // Retry runs outside the composer. Reload the saved draft after it succeeds.
      clearRetriedDraft(ownerId, id, answerStep, request.text);
      setReplayedAnswer(request.requestId);
    }
    if (request.action === 'message') {
      const step = messageStep ?? draftStep(session ?? result, true);
      clearRetriedDraft(ownerId, id, step, request.text);
      onMessageSent?.();
    }
    return result;
  }
  function retry(onMessageSent?: () => void) {
    if (sending) return;
    const input = pending.current;
    run(() => (input ? replay(input, onMessageSent) : retryPractice(id))).catch(() => undefined);
  }
  return {
    session,
    replayedAnswer,
    send,
    retry,
    refresh: async () => {
      const result = await query.refetch();
      if (result.isSuccess) setError(null);
      return result;
    },
    loading: query.isPending,
    busy: sending || Boolean(session?.busy) || Boolean(pending.current),
    error: error ?? session?.error ?? (query.error ? 'Practice could not be loaded.' : null),
    interrupted: Boolean(pending.current) && !sending,
  };
}
