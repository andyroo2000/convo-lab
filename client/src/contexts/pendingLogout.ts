import { useCallback, useEffect, useState } from 'react';
import { fetchWithCsrf } from '../lib/csrf';
import { authApi } from '../lib/authApi';

export const logoutKey = 'convolab:logout-pending';
let localPending = false;
let request: Promise<boolean> | undefined;

export function logoutPending() {
  try {
    if (localPending || localStorage.getItem(logoutKey) === '1') return true;
  } catch {
    // Check the fallback cookie.
  }
  return document.cookie.split('; ').includes(`${logoutKey}=1`);
}

export function markLogout(pending: boolean) {
  localPending = pending;
  try {
    if (pending) localStorage.setItem(logoutKey, '1');
    else localStorage.removeItem(logoutKey);
  } catch {
    // Use the cookie below when storage is blocked or full.
  }
  document.cookie = `${logoutKey}=1; Path=/; SameSite=Strict; Max-Age=${pending ? 31536000 : 0}${window.location.protocol === 'https:' ? '; Secure' : ''}`;
}

async function revoke() {
  try {
    const response = await fetchWithCsrf(authApi.logout, {
      method: 'POST',
      credentials: 'include',
    });
    if (!response.ok && response.status !== 401)
      throw new Error(`Logout failed with status ${response.status}`);
    markLogout(false);
    return true;
  } catch (error) {
    console.warn('Unable to revoke the server session during logout:', error);
    return false;
  }
}

export function retryLogout() {
  request ??= revoke().finally(() => {
    request = undefined;
  });
  return request;
}

export function usePendingLogout(clearLocalSession: () => Promise<void>) {
  const [pending, setPending] = useState(logoutPending);
  const finishLogout = useCallback(async () => {
    const complete = await retryLogout();
    setPending(!complete);
  }, []);

  const logout = async () => {
    markLogout(true);
    setPending(true);
    await Promise.all([clearLocalSession(), finishLogout()]);
  };

  useEffect(() => {
    const reconnect = () => {
      if (logoutPending()) finishLogout().catch(() => setPending(true));
    };
    const synchronize = (event: StorageEvent) => {
      if (event.key !== logoutKey) return;
      if (event.newValue) clearLocalSession().catch(() => setPending(true));
      localPending = Boolean(event.newValue);
      setPending(localPending);
    };
    window.addEventListener('online', reconnect);
    window.addEventListener('storage', synchronize);
    return () => {
      window.removeEventListener('online', reconnect);
      window.removeEventListener('storage', synchronize);
    };
  }, [clearLocalSession, finishLogout]);

  return { pending, logout, finishLogout };
}

export async function requireLogoutComplete() {
  if (logoutPending() && !(await retryLogout()))
    throw new Error('Finish signing out before signing in again.');
}

export function sessionIsCurrent(epoch: number, current: number) {
  return epoch === current && !logoutPending();
}
