import { createContext, useContext } from 'react';
import type { LoginInput, RegisterInput, User } from '../api';

export interface AuthState {
  user: User | null;
  checking: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useAuth() must be used inside <AuthProvider>');
  return state;
}
