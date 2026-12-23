"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { en } from "./translations/en";
import type { TranslationKey } from "./translations/en";
import { bn } from "./translations/bn";

export type Language = "en" | "bn";

export interface LanguageContextValue {
  /** Currently active language ("en" by default until restored from storage). */
  language: Language;
  /** Translation function; falls back to English for missing keys. */
  t: (key: TranslationKey) => string;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export { LanguageContext };

const STORAGE_KEY = "krishihat-language";

function getStoredLanguage(): Language {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "bn" ? "bn" : "en";
  } catch {
    return "en";
  }
}

const listeners = new Set<() => void>();
function emitChange(): void {
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function getSnapshot(): Language {
  return getStoredLanguage();
}
function getServerSnapshot(): Language {
  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  // useSyncExternalStore keeps SSR output stable ("en") and avoids
  // hydration mismatches; the stored preference is applied right after
  // hydration without flashing the wrong language.
  const language = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    document.documentElement.lang = language === "bn" ? "bn" : "en";
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures (private mode, etc.).
    }
    emitChange();
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "bn" : "en");
  }, [language, setLanguage]);

  const t = useCallback(
    (key: TranslationKey): string => {
      return language === "bn" ? bn[key] : en[key];
    },
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ language, t, setLanguage, toggleLanguage }),
    [language, t, setLanguage, toggleLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguageContext(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (context === null) {
    throw new Error("useLanguageContext must be used within a LanguageProvider");
  }
  return context;
}
