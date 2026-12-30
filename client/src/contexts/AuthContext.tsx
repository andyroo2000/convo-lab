import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  logoutPending,
  requireLogoutComplete,
  sessionIsCurrent,
  usePendingLogout,
} from './pendingLogout';
import { User } from '../types';
import { fetchWithCsrf } from '../lib/csrf';
import { clearAudioCache } from '../lib/audioCache';
import { AUTH_SESSION_EXPIRED_EVENT } from '../lib/authSession';
import { accountApi } from '../lib/accountApi';
import { authApi } from '../lib/authApi';
import { clearRetiredBrowserStudyStorage } from '../lib/retiredStudyStorage';
import {
  removeDeletedAccountJournal,
  retryJournalDeviceCleanup,
} from '../features/journal/journalDeviceCleanup';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  signup: (email: string, password: string, name: string, inviteCode: string) => Promise<void>;
  updateUser: (data: {
    displayName?: string;
    avatarColor?: string;
    avatarUrl?: string | null;
    preferredStudyLanguage?: string;
    preferredNativeLanguage?: string;
    proficiencyLevel?: string;
    onboardingCompleted?: boolean;
    seenSampleContentGuide?: boolean;
    seenCustomContentGuide?: boolean;
  }) => Promise<void>;
  deleteAccount: (currentPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthErrorPayload {
  message?: string;
  error?: {
    message?: string;
  };
}

type AuthErrorMessage = (error: AuthErrorPayload) => string;

interface AuthCredentialRequest {
  endpoint: string;
  credentials: Record<string, string>;
  getErrorMessage: AuthErrorMessage;
}

const getLoginErrorMessage: AuthErrorMessage = (error) => error.message || 'Login failed';

const getSignupErrorMessage: AuthErrorMessage = (error) =>
  error.error?.message || error.message || 'Signup failed';

const submitAuthCredentials = async ({
  endpoint,
  credentials,
  getErrorMessage,
}: AuthCredentialRequest): Promise<User> => {
  await requireLogoutComplete();
  const response = await fetchWithCsrf(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    const error = (await response.json()) as AuthErrorPayload;
    throw new Error(getErrorMessage(error));
  }

  return response.json();
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const sessionEpoch = React.useRef(0);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const clearLocalSession = useCallback(async () => {
    sessionEpoch.current += 1;
    setUser(null);
    queryClient.clear();
    await clearAudioCache().catch((error) => {
      console.warn('Unable to clear audio cache after session ended:', error);
    });
  }, [queryClient]);

  const { pending, logout, finishLogout } = usePendingLogout(clearLocalSession);

  const checkAuth = useCallback(async () => {
    const epoch = sessionEpoch.current;
    try {
      if (logoutPending()) {
        await finishLogout();
        return;
      }
      const response = await fetch(accountApi.currentUser, {
        credentials: 'include',
      });

      if (response.ok) {
        const userData = await response.json();
        if (sessionIsCurrent(epoch, sessionEpoch.current)) setUser(userData);
      } else if (response.status === 401) {
        await clearLocalSession();
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setLoading(false);
    }
  }, [clearLocalSession, finishLogout]);

  useEffect(() => {
    clearRetiredBrowserStudyStorage();
    try {
      retryJournalDeviceCleanup();
    } catch {
      console.warn('Journal device cleanup will retry when browser storage is available.');
    }
    // Check for existing session
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const handleSessionExpired = () => {
      clearLocalSession().catch((error) => {
        console.warn('Unable to clear local session after it expired:', error);
      });
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => {
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, [clearLocalSession]);

  const login = async (email: string, password: string) => {
    setUser(
      await submitAuthCredentials({
        endpoint: authApi.login,
        credentials: { email, password },
        getErrorMessage: getLoginErrorMessage,
      })
    );
  };

  const signup = async (email: string, password: string, name: string, inviteCode: string) => {
    setUser(
      await submitAuthCredentials({
        endpoint: authApi.signup,
        credentials: { email, password, name, inviteCode },
        getErrorMessage: getSignupErrorMessage,
      })
    );
  };

  const updateUser = async (data: {
    displayName?: string;
    avatarColor?: string;
    avatarUrl?: string | null;
    preferredStudyLanguage?: string;
    preferredNativeLanguage?: string;
    proficiencyLevel?: string;
    onboardingCompleted?: boolean;
    seenSampleContentGuide?: boolean;
    seenCustomContentGuide?: boolean;
  }) => {
    const response = await fetchWithCsrf(accountApi.currentUser, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Update failed');
    }

    const userData = await response.json();
    setUser(userData);
  };

  const deleteAccount = async (currentPassword: string) => {
    const ownerId = user ? String(user.id) : null;
    const response = await fetchWithCsrf(accountApi.currentUser, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(accountApi.deleteBody(currentPassword)),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || error.message || 'Delete failed');
    }

    try {
      if (ownerId) removeDeletedAccountJournal(ownerId);
    } catch {
      console.warn('Account deleted; journal device cleanup will retry when storage is available.');
    } finally {
      await clearLocalSession();
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const response = await fetchWithCsrf(accountApi.passwordPath, {
      method: accountApi.passwordMethod,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(accountApi.passwordBody(currentPassword, newPassword)),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || error.message || 'Password change failed');
    }
  };

  const refreshUser = useCallback(async () => {
    await checkAuth();
  }, [checkAuth]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      signup,
      updateUser,
      deleteAccount,
      changePassword,
      refreshUser,
    }),
    // Functions are stable, only re-memoize when user/loading changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, loading]
  );

  return (
    <AuthContext.Provider value={value}>
      {pending && (
        <div role="alert">
          Your writing is hidden. Sign-out is incomplete. Reconnect before leaving this device.
          <button type="button" onClick={finishLogout}>
            Retry sign-out
          </button>
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
