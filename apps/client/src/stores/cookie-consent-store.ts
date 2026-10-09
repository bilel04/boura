import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CookiePreferences {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
}

interface CookieConsentState {
  hasConsented: boolean;
  preferences: CookiePreferences;
  preferencesOpen: boolean;
  acceptAll: () => void;
  rejectAll: () => void;
  savePreferences: (prefs: Pick<CookiePreferences, 'analytics' | 'marketing'>) => void;
  openPreferences: () => void;
  closePreferences: () => void;
}

export const useCookieConsent = create<CookieConsentState>()(
  persist(
    (set) => ({
      hasConsented: false,
      preferences: { necessary: true, analytics: false, marketing: false },
      preferencesOpen: false,

      acceptAll: () =>
        set({
          hasConsented: true,
          preferences: { necessary: true, analytics: true, marketing: true },
          preferencesOpen: false,
        }),

      rejectAll: () =>
        set({
          hasConsented: true,
          preferences: { necessary: true, analytics: false, marketing: false },
          preferencesOpen: false,
        }),

      savePreferences: (prefs) =>
        set({
          hasConsented: true,
          preferences: { necessary: true, ...prefs },
          preferencesOpen: false,
        }),

      openPreferences: () => set({ preferencesOpen: true }),
      closePreferences: () => set({ preferencesOpen: false }),
    }),
    {
      name: 'cookie-consent',
      partialize: (state) => ({
        hasConsented: state.hasConsented,
        preferences: state.preferences,
      }),
    },
  ),
);
