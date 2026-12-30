import type { User } from '../types';
import { accountApi } from '../lib/accountApi';
import { logoutPending, sessionIsCurrent } from './pendingLogout';

interface Session {
  sessionEpoch: { current: number };
  setUser: (user: User) => void;
  clearLocalSession: () => Promise<void>;
  finishLogout: () => Promise<void>;
}

export async function commitSession(
  sessionEpoch: Session['sessionEpoch'],
  setUser: Session['setUser'],
  response: Promise<User>,
  epoch = sessionEpoch.current
) {
  const user = await response;
  if (sessionIsCurrent(epoch, sessionEpoch.current)) setUser(user);
}

export async function checkBrowserSession({
  sessionEpoch,
  setUser,
  clearLocalSession,
  finishLogout,
}: Session) {
  if (logoutPending()) {
    await finishLogout();
    return;
  }
  const epoch = sessionEpoch.current;
  const response = await fetch(accountApi.currentUser, { credentials: 'include' });
  if (!sessionIsCurrent(epoch, sessionEpoch.current)) return;
  if (response.ok) await commitSession(sessionEpoch, setUser, response.json(), epoch);
  else if (response.status === 401) await clearLocalSession();
}
