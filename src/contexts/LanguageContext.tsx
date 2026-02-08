import { useState, useEffect, ReactNode, useCallback, useRef } from "react";
import { LanguageCode, getTranslation, SUPPORTED_LANGUAGES } from "@/i18n/translations";
import { supabase } from "@/integrations/supabase/client";
import { LanguageContext } from "@/contexts/language";

// Re-export useLanguage from the stable module for backward compatibility
export { useLanguage } from "@/contexts/language";

const STORAGE_KEY = "app_language";

function detectBrowserLanguage(): LanguageCode {
  const browserLang = navigator.language.split("-")[0];
  const supported = SUPPORTED_LANGUAGES.find(l => l.code === browserLang);
  return supported ? supported.code : "en";
}

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // localStorage blocked - ignore
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    // Try to get from localStorage first (fast initial load)
    const stored = safeGetItem(STORAGE_KEY);
    if (stored && SUPPORTED_LANGUAGES.some(l => l.code === stored)) {
      return stored as LanguageCode;
    }
    // Fall back to browser detection
    return detectBrowserLanguage();
  });
  const [isLoading, setIsLoading] = useState(false); // Don't block on language loading
  const [userId, setUserId] = useState<string | null>(null);
  const languageLoadedFromDB = useRef(false);

  // Helper to load language from profile
  const loadLanguageFromProfile = useCallback(async (uid: string) => {
    if (languageLoadedFromDB.current) return; // Only load once per session
    
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("language")
        .eq("user_id", uid)
        .single();
      
      if (profile?.language && SUPPORTED_LANGUAGES.some(l => l.code === profile.language)) {
        const dbLang = profile.language as LanguageCode;
        setLanguageState(dbLang);
        safeSetItem(STORAGE_KEY, dbLang);
        languageLoadedFromDB.current = true;
      }
    } catch (error) {
      console.error("Error loading language preference:", error);
    }
  }, []);

  // Listen for auth changes - this is the primary way to get user state
  // Don't call getSession separately (AuthContext already does that)
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      try {
        if (session?.user) {
          setUserId(session.user.id);
          // Load language from profile (non-blocking)
          loadLanguageFromProfile(session.user.id);
        } else {
          setUserId(null);
          languageLoadedFromDB.current = false;
        }
      } catch (error) {
        console.error("Error in auth state change handler:", error);
      }
    });

    // Mark as not loading immediately - language is already set from localStorage
    setIsLoading(false);

    return () => subscription.unsubscribe();
  }, [loadLanguageFromProfile]);

  // Function to set language and persist to both localStorage and database
  const setLanguage = useCallback(async (lang: LanguageCode) => {
    setLanguageState(lang);
    safeSetItem(STORAGE_KEY, lang);

    // If user is authenticated, also save to database
    if (userId) {
      try {
        await supabase
          .from("profiles")
          .update({ 
            language: lang,
            updated_at: new Date().toISOString()
          })
          .eq("user_id", userId);
      } catch (error) {
        console.error("Error saving language preference to database:", error);
      }
    }
  }, [userId]);

  // Update document lang attribute for accessibility and SEO
  useEffect(() => {
    document.documentElement.lang = language;
    // Set text direction for RTL languages (Arabic)
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  const t = getTranslation(language);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, supportedLanguages: SUPPORTED_LANGUAGES, isLoading }}>
      {children}
    </LanguageContext.Provider>
  );
}

// useLanguage is re-exported from the top of this file via "@/contexts/language"
