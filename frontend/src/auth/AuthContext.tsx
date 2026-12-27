import { useEffect, useState, type ReactNode } from 'react';
import { api, type User } from '../api';
import { onSessionExpired } from '../api/token';
import { AuthContext, type AuthState } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api.me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => onSessionExpired(() => setUser(null)), []);

  const state: AuthState = {
    user,
    checking,
    login: async (input) => setUser(await api.login(input)),
    register: async (input) => setUser(await api.register(input)),
    logout: async () => {
      await api.logout();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
