"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Lang = "pt" | "en";

type LangContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: <T>(pt: T, en: T) => T;
};

const LangContext = createContext<LangContextValue | null>(null);

const STORAGE_KEY = "lagar-lang";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "pt" || stored === "en") setLangState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const t = useCallback(<T,>(pt: T, en: T): T => (lang === "pt" ? pt : en), [
    lang,
  ]);

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LanguageProvider");
  return ctx;
}

type TProps = {
  pt: ReactNode;
  en: ReactNode;
};

export function T({ pt, en }: TProps) {
  const { lang } = useLang();
  return <>{lang === "pt" ? pt : en}</>;
}
