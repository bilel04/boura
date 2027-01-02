import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { disableAnalytics } from '@/lib/analytics';

export interface CookiePreferences {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
}

interface CookieConsentState {
  hasConsented: boolean;
  preferences: CookiePreferences;
  preferencesOpen: boolean;
  /** Message bref après un choix. */
  notice: 'saved' | 'stopped' | null;
  /** La mesure d'audience a été retirée pendant cette visite. */
  withdrawn: boolean;
  clearNotice: () => void;
  acceptAll: () => void;
  rejectAll: () => void;
  savePreferences: (prefs: Pick<CookiePreferences, 'analytics' | 'marketing'>) => void;
  openPreferences: () => void;
  closePreferences: () => void;
}

export const useCookieConsent = create<CookieConsentState>()(
  persist(
    (set, get) => {
      // La mesure est arrêtée avant que l'écran l'annonce
      const choose = (prefs: Pick<CookiePreferences, 'analytics' | 'marketing'>) => {
        const stopped = get().preferences.analytics && !prefs.analytics;
        if (stopped) disableAnalytics();
        set({
          hasConsented: true,
          preferences: { necessary: true, ...prefs },
          preferencesOpen: false,
          notice: stopped ? 'stopped' : 'saved',
          withdrawn: !prefs.analytics && (stopped || get().withdrawn),
        });
      };

      return {
        hasConsented: false,
        preferences: { necessary: true, analytics: false, marketing: false },
        preferencesOpen: false,
        notice: null,
        withdrawn: false,

        acceptAll: () => choose({ analytics: true, marketing: true }),
        rejectAll: () => choose({ analytics: false, marketing: false }),
        savePreferences: choose,
        clearNotice: () => set({ notice: null }),

        openPreferences: () => set({ preferencesOpen: true }),
        closePreferences: () => set({ preferencesOpen: false }),
      };
    },
    {
      name: 'cookie-consent',
      partialize: (state) => ({
        hasConsented: state.hasConsented,
        preferences: state.preferences,
      }),
    },
  ),
);
