import { create } from 'zustand';
import { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set) => {
  // Load from localStorage
  const stored = localStorage.getItem('auth-storage');
  const initial = stored ? JSON.parse(stored) : { user: null, token: null, isAuthenticated: false };

  return {
    ...initial,
    login: (token, user) => {
      const newState = { token, user, isAuthenticated: true };
      set(newState);
      localStorage.setItem('auth-storage', JSON.stringify(newState));
    },
    logout: () => {
      const newState = { token: null, user: null, isAuthenticated: false };
      set(newState);
      localStorage.setItem('auth-storage', JSON.stringify(newState));
    },
    updateUser: (user) => {
      set((state) => {
        const newState = { ...state, user };
        localStorage.setItem('auth-storage', JSON.stringify(newState));
        return newState;
      });
    },
  };
});
