import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { markLogout } from '../pendingLogout';
import { AuthProvider, useAuth } from '../AuthContext';
import { CSRF_TOKEN_COOKIE_NAME, CSRF_TOKEN_HEADER_NAME } from '../../lib/csrf';
import { AUTH_SESSION_EXPIRED_EVENT } from '../../lib/authSession';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

let queryClient: QueryClient;

// Wrapper component for hooks
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>{children}</AuthProvider>
  </QueryClientProvider>
);

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    document.cookie = `${CSRF_TOKEN_COOKIE_NAME}=test-csrf-token`;
    // Default: no session
    mockFetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Not authenticated' }),
    });
  });

  afterEach(() => {
    markLogout(false);
    vi.restoreAllMocks();
  });

  describe('useAuth hook', () => {
    it('should throw error when used outside AuthProvider', () => {
      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useAuth());
      }).toThrow('useAuth must be used within an AuthProvider');

      consoleSpy.mockRestore();
    });

    it('should provide initial state with no user', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.user).toBe(null);
    });

    it('should load existing user on mount', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
    });

    it('should clear a stale user when an API request reports an expired session', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });
      const postMessage = vi.fn();
      Object.defineProperty(window.navigator, 'serviceWorker', {
        configurable: true,
        value: {
          controller: { postMessage },
          ready: Promise.resolve({ active: { postMessage } }),
        },
      });
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(mockUser);
      });
      queryClient.setQueryData(['study', 'overview'], { due: 12 });
      act(() => {
        window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
      });

      expect(result.current.user).toBe(null);
      expect(queryClient.getQueryData(['study', 'overview'])).toBeUndefined();
      await waitFor(() => {
        expect(postMessage).toHaveBeenCalledWith({ type: 'CLEAR_AUDIO_CACHE' });
      });
    });

    it('should clear a stale user when an auth refresh returns unauthorized', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockUser,
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 401,
          json: async () => ({ error: 'Not authenticated' }),
        });
      const postMessage = vi.fn();
      Object.defineProperty(window.navigator, 'serviceWorker', {
        configurable: true,
        value: {
          controller: { postMessage },
          ready: Promise.resolve({ active: { postMessage } }),
        },
      });
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(mockUser);
      });
      queryClient.setQueryData(['study', 'overview'], { due: 12 });
      await act(async () => {
        await result.current.refreshUser();
      });

      expect(result.current.user).toBe(null);
      expect(queryClient.getQueryData(['study', 'overview'])).toBeUndefined();
      expect(postMessage).toHaveBeenCalledWith({ type: 'CLEAR_AUDIO_CACHE' });
    });
  });

  describe('login', () => {
    it('should set user on successful login', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };

      // First call: checkAuth (no session)
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Not authenticated' }),
      });

      // Second call: switch from the legacy CSRF cookie to Learning OS.
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 204,
        json: async () => ({}),
      });

      // Third call: login
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.login('test@example.com', 'password');
      });

      expect(result.current.user).toEqual(mockUser);
      expect(mockFetch).toHaveBeenLastCalledWith(
        expect.stringContaining('/api/convolab/browser/auth/login'),
        expect.objectContaining({
          method: 'POST',
          credentials: 'include',
          headers: expect.any(Object),
        })
      );
      const headers = new Headers(mockFetch.mock.calls.at(-1)?.[1]?.headers);
      expect(headers.get(CSRF_TOKEN_HEADER_NAME)).toBe('test-csrf-token');
    });

    it('should throw error on failed login', async () => {
      // First call: checkAuth
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Not authenticated' }),
      });

      // Second call: login fails
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'Invalid credentials' }),
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.login('test@example.com', 'wrongpassword');
        })
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('logout', () => {
    it('should clear user and audio cache on logout', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };
      const postMessage = vi.fn();
      Object.defineProperty(window.navigator, 'serviceWorker', {
        configurable: true,
        value: {
          controller: { postMessage },
          ready: Promise.resolve({ active: { postMessage } }),
        },
      });

      // First call: checkAuth (has session)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      // Second call: logout
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Logged out' }),
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(mockUser);
      });

      await act(async () => {
        await result.current.logout();
      });

      expect(result.current.user).toBe(null);
      expect(postMessage).toHaveBeenCalledWith({ type: 'CLEAR_AUDIO_CACHE' });
    });

    it('should clear local user data when the logout request fails', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };
      const postMessage = vi.fn();
      Object.defineProperty(window.navigator, 'serviceWorker', {
        configurable: true,
        value: {
          controller: { postMessage },
          ready: Promise.resolve({ active: { postMessage } }),
        },
      });
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      mockFetch.mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/convolab/auth/me') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => mockUser,
          });
        }
        if (url === '/sanctum/csrf-cookie') {
          return Promise.resolve({
            ok: true,
            status: 204,
            json: async () => ({}),
          });
        }
        if (url === '/api/convolab/browser/auth/logout') {
          return Promise.reject(new Error('Network unavailable'));
        }
        throw new Error(`Unexpected request: ${url}`);
      });

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.user).toEqual(mockUser));
      queryClient.setQueryData(['study', 'overview'], { due: 12 });

      await act(async () => {
        await result.current.logout();
      });

      expect(result.current.user).toBeNull();
      expect(queryClient.getQueryData(['study', 'overview'])).toBeUndefined();
      expect(postMessage).toHaveBeenCalledWith({ type: 'CLEAR_AUDIO_CACHE' });
      expect(consoleWarn).toHaveBeenCalledWith(
        'Unable to revoke the server session during logout:',
        expect.any(Error)
      );
    });
  });

  it('retries a pending logout before loading a session and again on reconnect', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    markLogout(true);
    mockFetch.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem('convolab:logout-pending')).toBe('1');
    mockFetch.mockResolvedValue({ ok: true, status: 204 });
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(localStorage.getItem('convolab:logout-pending')).toBeNull());
    expect(
      mockFetch.mock.calls.every(
        ([url]) => String(url).includes('logout') || String(url).includes('csrf')
      )
    ).toBe(true);
  });

  describe('signup', () => {
    it('should set user on successful signup', async () => {
      const mockUser = {
        id: '1',
        email: 'new@example.com',
        name: 'New User',
        role: 'user',
      };

      // First call: checkAuth
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Not authenticated' }),
      });

      // Second call: signup
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.signup('new@example.com', 'password', 'New User', 'INVITE123');
      });

      expect(result.current.user).toEqual(mockUser);
    });
  });

  describe('updateUser', () => {
    it('should update user data', async () => {
      const initialUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        displayName: null,
        role: 'user',
      };

      const updatedUser = {
        ...initialUser,
        displayName: 'New Display Name',
      };

      // First call: checkAuth
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => initialUser,
      });

      // Second call: updateUser
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => updatedUser,
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(initialUser);
      });

      await act(async () => {
        await result.current.updateUser({ displayName: 'New Display Name' });
      });

      expect(result.current.user).toEqual(updatedUser);
    });
  });

  describe('deleteAccount', () => {
    it('should clear user on account deletion', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };

      // First call: checkAuth
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      // Second call: delete
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Account deleted' }),
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(mockUser);
      });
      queryClient.setQueryData(['study', 'overview'], { due: 12 });

      await act(async () => {
        await result.current.deleteAccount('correct-password123');
      });

      expect(result.current.user).toBe(null);
      expect(queryClient.getQueryData(['study', 'overview'])).toBeUndefined();
      expect(mockFetch).toHaveBeenLastCalledWith(
        expect.stringContaining('/api/convolab/auth/me'),
        expect.objectContaining({
          method: 'DELETE',
          credentials: 'include',
          body: JSON.stringify({ current_password: 'correct-password123' }),
        })
      );
      const headers = new Headers(mockFetch.mock.calls.at(-1)?.[1]?.headers);
      expect(headers.get('Content-Type')).toBe('application/json');
      expect(headers.get(CSRF_TOKEN_HEADER_NAME)).toBe('test-csrf-token');
    });

    it('keeps the current user when account deletion fails', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };
      mockFetch
        .mockResolvedValueOnce({ ok: true, json: async () => mockUser })
        .mockResolvedValueOnce({
          ok: false,
          json: async () => ({ error: { message: 'Current password is incorrect' } }),
        });

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.user).toEqual(mockUser));

      await expect(
        act(async () => {
          await result.current.deleteAccount('wrong-password');
        })
      ).rejects.toThrow('Current password is incorrect');
      expect(result.current.user).toEqual(mockUser);
    });
  });

  describe('changePassword', () => {
    it('should change password successfully', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };

      // First call: checkAuth
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      // Second call: changePassword
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Password changed' }),
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(mockUser);
      });

      // Should not throw
      await act(async () => {
        await result.current.changePassword('oldPassword', 'newPassword');
      });

      // User should still be logged in
      expect(result.current.user).toEqual(mockUser);
    });

    it('should throw error on failed password change', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'user',
      };

      // First call: checkAuth
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      // Second call: changePassword fails
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: { message: 'Current password is incorrect' } }),
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.user).toEqual(mockUser);
      });

      await expect(
        act(async () => {
          await result.current.changePassword('wrongPassword', 'newPassword');
        })
      ).rejects.toThrow('Current password is incorrect');
    });
  });
});
