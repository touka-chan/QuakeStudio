import { create } from 'zustand';

import { apiLogin, apiLogout, apiMe, apiRegister, type ApiLogin, type ApiUser } from '@/api/auth';
import { isBackendAvailable } from '@/api/client';
import { isBackendEnabled } from '@/api/config';

/* =========================================================================
   Student sign-in state (revisions 11/12).

   One session serves both worlds: a student signs in to sync saved runs,
   and an admin signs in with the same credentials to reach /admin (which
   additionally requires the admin flag, enforced by the API). When no API
   is configured — the APK, or a purely static build — this store stays
   inert and the app behaves exactly as it did before accounts existed.
   ========================================================================= */

export type AuthStatus = 'unknown' | 'checking' | 'anon' | 'authed' | 'unavailable';

type AuthState = {
  user: ApiUser | null;
  status: AuthStatus;
  backendAvailable: boolean | null;
  refresh: () => Promise<ApiUser | null>;
  login: (email: string, password: string) => Promise<ApiLogin>;
  register: (name: string, email: string, password: string) => Promise<ApiLogin>;
  logout: () => Promise<void>;
  setBackendAvailable: (value: boolean) => void;
};

let refreshInFlight: Promise<ApiUser | null> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  status: isBackendEnabled() ? 'unknown' : 'unavailable',
  backendAvailable: null,

  setBackendAvailable: (value) => set({ backendAvailable: value }),

  refresh: async () => {
    if (!isBackendEnabled()) {
      set({ status: 'unavailable', backendAvailable: false });
      return null;
    }
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      set({ status: 'checking' });
      try {
        const available = await isBackendAvailable();
        set({ backendAvailable: available });
        if (!available) {
          set({ status: 'unavailable', user: null });
          return null;
        }
        const me = await apiMe();
        if (me) {
          set({ status: 'authed', user: me.admin });
          return me.admin;
        }
        set({ status: 'anon', user: null });
        return null;
      } catch {
        set({ status: 'unavailable', user: null });
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  },

  login: async (email, password) => {
    const result = await apiLogin(email, password);
    set({ status: 'authed', user: result.admin, backendAvailable: true });
    return result;
  },

  register: async (name, email, password) => {
    const result = await apiRegister(email, password, name);
    set({ status: 'authed', user: result.admin, backendAvailable: true });
    return result;
  },

  logout: async () => {
    try {
      await apiLogout();
    } catch {
      // The cookie may already be gone; forget the user locally regardless.
    }
    set({ status: 'anon', user: null });
    void get().refresh();
  },
}));
