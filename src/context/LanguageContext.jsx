import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LANG_META, SUPPORTED_LANGS, translations } from '../i18n/translations';

const STORAGE_KEY = 'efecto_lang';
const LanguageContext = createContext(null);

function detectInitialLanguage() {
  if (typeof window === 'undefined') return 'en';

  // 1. Explicit URL query param (?lang=es|fr|en) for shareable translated links & hreflang
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang')?.toLowerCase().slice(0, 2);
    if (paramLang && SUPPORTED_LANGS.includes(paramLang)) {
      return paramLang;
    }
  } catch {
    // ignore malformed URL params
  }

  // 2. Saved manual choice
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED_LANGS.includes(saved)) {
      return saved;
    }
  } catch {
    // ignore storage restrictions
  }

  // 3. Automatic browser language detection (Spanish / French / English)
  const browserLangs = navigator.languages?.length
    ? navigator.languages
    : [navigator.language || 'en'];

  for (const raw of browserLangs) {
    const base = String(raw).toLowerCase().slice(0, 2);
    if (SUPPORTED_LANGS.includes(base)) {
      return base;
    }
  }

  return 'en';
}

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(detectInitialLanguage);

  const setLang = useCallback((nextLang) => {
    const normalized = String(nextLang).toLowerCase().slice(0, 2);
    if (!SUPPORTED_LANGS.includes(normalized)) return;
    setLangState(normalized);
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Convenience quick-toggle for Spanish auto-translate
  const toggleSpanish = useCallback(() => {
    setLang(lang === 'es' ? 'en' : 'es');
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      langMeta: LANG_META[lang] || LANG_META.en,
      setLang,
      toggleSpanish,
      t: translations[lang] || translations.en,
    }),
    [lang, setLang, toggleSpanish]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
};
