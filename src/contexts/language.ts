import { createContext, useContext } from "react";
import type { LanguageCode, TranslationKeys } from "@/i18n/translations";
import { SUPPORTED_LANGUAGES } from "@/i18n/translations";

export interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationKeys;
  supportedLanguages: typeof SUPPORTED_LANGUAGES;
  isLoading: boolean;
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
