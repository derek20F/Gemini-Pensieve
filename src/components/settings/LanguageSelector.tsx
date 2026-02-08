import { useLanguage } from "@/contexts/language";
import { LanguageCode } from "@/i18n/translations";
import { cn } from "@/lib/utils";

interface LanguageSelectorProps {
  variant?: "grid" | "compact";
  showNativeName?: boolean;
  className?: string;
}

export function LanguageSelector({ 
  variant = "grid", 
  showNativeName = true,
  className 
}: LanguageSelectorProps) {
  const { language, setLanguage, supportedLanguages } = useLanguage();

  if (variant === "compact") {
    return (
      <div className={cn("flex flex-wrap gap-2", className)}>
        {supportedLanguages.map((lang) => (
          <button
            key={lang.code}
            onClick={() => setLanguage(lang.code as LanguageCode)}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all",
              "hover:bg-muted/50",
              language === lang.code
                ? "border-primary bg-primary/5"
                : "border-muted bg-card"
            )}
          >
            <span className="text-xl">{lang.flag}</span>
            <span className="text-sm font-medium text-foreground">
              {showNativeName ? lang.nativeName : lang.name}
            </span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3", className)}>
      {supportedLanguages.map((lang) => (
        <button
          key={lang.code}
          onClick={() => setLanguage(lang.code as LanguageCode)}
          className={cn(
            "flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all",
            "hover:bg-muted/50 cursor-pointer",
            language === lang.code
              ? "border-primary bg-primary/5 shadow-md"
              : "border-muted bg-card hover:border-muted-foreground/30"
          )}
        >
          <span className="text-3xl mb-2">{lang.flag}</span>
          <span className="text-sm font-medium text-foreground">{lang.nativeName}</span>
          {lang.nativeName !== lang.name && (
            <span className="text-xs text-muted-foreground">{lang.name}</span>
          )}
        </button>
      ))}
    </div>
  );
}
