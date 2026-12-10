import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getProfile } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ user: null, status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getProfile({ signal: controller.signal })
      .then(({ user }) => {
        if (!controller.signal.aborted) setSession({ user, status: 'authenticated' });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSession({ user: null, status: error.status === 401 ? 'guest' : 'error' });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  const setUser = useCallback((user) => {
    setSession({ user, status: user ? 'authenticated' : 'guest' });
  }, []);

  function retry() {
    setSession({ user: null, status: 'loading' });
    setAttempt((value) => value + 1);
  }

  return <AuthContext.Provider value={{ ...session, setUser, retry }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
