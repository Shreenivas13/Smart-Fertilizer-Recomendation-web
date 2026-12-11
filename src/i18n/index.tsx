import React, { createContext, useContext, useState } from 'react';
import type { Language } from '../types/domain';
import type { TranslationDictionary } from './types';
import { en } from './en';
import { mr } from './mr';
import { hi } from './hi';

const DICTIONARIES: Record<Language, TranslationDictionary> = { en, mr, hi };

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDictionary;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  t: en,
});

const STORAGE_KEY = 'krishisetu_language';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'mr' || saved === 'hi') return saved;
    } catch {
      // ignore storage errors in restricted environments
    }
    return 'en';
  });

  const setLanguage = (lang: Language) => {
    setLangState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  };

  return React.createElement(
    LanguageContext.Provider,
    { value: { language, setLanguage, t: DICTIONARIES[language] } },
    children,
  );
}

export function useTranslation() {
  return useContext(LanguageContext);
}
