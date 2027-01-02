import { clearCookingSessions } from '../../utils/cookSession.js';
import { localizeValue as __translateUiValue, useLocale } from '../../lib/locale.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../../services/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { locale } = useLocale();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const accessTokenRef = useRef(null);
  const pendingRefresh = useRef(null);
  const sessionVersion = useRef(0);
  const authQueue = useRef(Promise.resolve());

  const enqueueAuth = useCallback((operation) => {
    // These requests can all set or clear the same browser cookie.
    const result = authQueue.current.then(operation);
    authQueue.current = result.catch(() => {});
    return result;
  }, []);

  const previousOwner = useRef(undefined);
  const ownerKey = 'bepnha.cook-owner';
  useEffect(() => {
    if (status === 'loading' || status === 'submitting') return;
    const owner = user?.id ?? null;
    let previous = previousOwner.current;
    try {
      // A full reload between accounts loses the React ref, but not this tab's marker.
      if (previous === undefined) {
        const saved = window.sessionStorage.getItem(ownerKey);
        if (saved !== null) previous = saved || null;
      }
      if (owner || !error) window.sessionStorage.setItem(ownerKey, owner ?? '');
    } catch { /* Storage is optional. */ }
    if (!owner && error) return;
    if (previous !== undefined && owner !== previous) clearCookingSessions(previous);
    previousOwner.current = owner;
  }, [status, user?.id, error]);

  const applySession = useCallback((session) => {
    accessTokenRef.current = session?.accessToken || null;
    setUser(session?.user || null);
    setStatus(session?.user ? 'authenticated' : 'unauthenticated');
    setError(null);
  }, []);

  const refreshSession = useCallback(() => {
    const version = sessionVersion.current;
    if (pendingRefresh.current?.version === version) return pendingRefresh.current.promise;
    const refresh = { version };
    refresh.promise = enqueueAuth(async () => {
      try {
        if (version !== sessionVersion.current) return null;
        const session = await authApi.refresh();
        if (version !== sessionVersion.current) return null;
        applySession(session);
        return session;
      } catch (refreshError) {
        if (version !== sessionVersion.current) return null;
        applySession(null);
        if (refreshError.status !== 401) setError(refreshError.message);
        return null;
      } finally {
        if (pendingRefresh.current === refresh) pendingRefresh.current = null;
      }
    });
    pendingRefresh.current = refresh;
    return refresh.promise;
  }, [applySession, enqueueAuth]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const authenticate = useCallback((send, input) => {
    sessionVersion.current += 1;
    return enqueueAuth(async () => {
      setStatus('submitting');
      setError(null);
      try {
        const session = await send(input);
        applySession(session);
        return session;
      } catch (authError) {
        setStatus(accessTokenRef.current ? 'authenticated' : 'unauthenticated');
        setError(authError);
        throw authError;
      }
    });
  }, [applySession, enqueueAuth]);

  const signIn = useCallback((input) => authenticate(authApi.login, input), [authenticate]);
  const signUp = useCallback((input) => authenticate(authApi.register, input), [authenticate]);

  const endSession = useCallback((send) => {
    sessionVersion.current += 1;
    return enqueueAuth(async () => {
      try {
        await send();
      } finally {
        applySession(null);
      }
    });
  }, [applySession, enqueueAuth]);

  const signOut = useCallback(() => endSession(authApi.logout), [endSession]);
  const signOutAll = useCallback(() => endSession(() => authApi.logoutAll(accessTokenRef.current)), [endSession]);

  const updateUser = useCallback((nextUser) => {
    setUser((current) => (current && current.id === nextUser?.id ? { ...current, ...nextUser } : current));
  }, []);

  const value = useMemo(() => ({
    user,
    status,
    error,
    accessToken: accessTokenRef.current,
    isLoading: status === 'loading',
    isAuthenticated: status === 'authenticated',
    signIn,
    signUp,
    signOut,
    signOutAll,
    locale,
    refreshSession,
    updateUser,
  }), [error, locale, refreshSession, signIn, signOut, signOutAll, signUp, status, user, updateUser]);

  return <AuthContext.Provider value={value}>{__translateUiValue((children))}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
