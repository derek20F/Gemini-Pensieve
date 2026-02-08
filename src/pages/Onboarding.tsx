import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import { useLanguage } from "@/contexts/language";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { LanguageSelector } from "@/components/settings/LanguageSelector";
import { toast } from "sonner";
import { ChevronRight, ChevronLeft, Sparkles, Loader2, Globe } from "lucide-react";

const MBTI_TYPES = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP",
];

// Cute animal SVG components
const BunnyIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="currentColor">
    <ellipse cx="22" cy="16" rx="6" ry="14" />
    <ellipse cx="42" cy="16" rx="6" ry="14" />
    <circle cx="32" cy="40" r="18" />
    <circle cx="26" cy="36" r="3" fill="hsl(var(--background))" />
    <circle cx="38" cy="36" r="3" fill="hsl(var(--background))" />
    <ellipse cx="32" cy="44" rx="2" ry="1.5" className="text-primary" />
  </svg>
);

const CatIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="currentColor">
    <polygon points="14,8 22,28 8,28" />
    <polygon points="50,8 42,28 56,28" />
    <ellipse cx="32" cy="40" rx="20" ry="16" />
    <circle cx="24" cy="36" r="3" fill="hsl(var(--background))" />
    <circle cx="40" cy="36" r="3" fill="hsl(var(--background))" />
    <ellipse cx="32" cy="44" rx="2" ry="1.5" className="text-primary" />
  </svg>
);

const BearIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="currentColor">
    <circle cx="14" cy="18" r="8" />
    <circle cx="50" cy="18" r="8" />
    <circle cx="32" cy="36" r="22" />
    <circle cx="24" cy="32" r="3" fill="hsl(var(--background))" />
    <circle cx="40" cy="32" r="3" fill="hsl(var(--background))" />
    <ellipse cx="32" cy="42" rx="3" ry="2" className="text-primary" />
  </svg>
);

const PawIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="currentColor">
    <ellipse cx="32" cy="42" rx="14" ry="12" />
    <circle cx="18" cy="24" r="6" />
    <circle cx="32" cy="18" r="6" />
    <circle cx="46" cy="24" r="6" />
    <circle cx="14" cy="38" r="5" />
    <circle cx="50" cy="38" r="5" />
  </svg>
);

const TOTAL_STEPS = 5;

export default function Onboarding() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [generatingAvatar, setGeneratingAvatar] = useState(false);

  // Companion settings
  const [name, setName] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "neutral">("neutral");
  const [mbti, setMbti] = useState("ENFJ");
  const [proactivity, setProactivity] = useState([3]);
  const [appearance, setAppearance] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  // User profile
  const [displayName, setDisplayName] = useState("");
  const [interests, setInterests] = useState("");

  const generateAvatar = async () => {
    if (!appearance.trim()) {
      toast.error(t.toast_avatar_error);
      return;
    }
    
    setGeneratingAvatar(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-pet-avatar", {
        body: { appearance, name, gender },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setAvatarPreview(data.avatar_base64);
      toast.success(t.toast_avatar_generated);
    } catch (error) {
      console.error("Avatar generation error:", error);
      toast.error(t.toast_avatar_error, { description: (error as Error).message });
    } finally {
      setGeneratingAvatar(false);
    }
  };

  const handleComplete = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const interestsList = interests.split(",").map((i) => i.trim()).filter(Boolean);

      // 1. Create profile
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .insert({
          user_id: user.id,
          display_name: displayName,
          interests: interestsList,
          language: language,
        })
        .select()
        .single();

      if (profileError) throw profileError;

      // 2. Create companion and select it back
      const { data: companion, error: companionError } = await supabase
        .from("ai_companions")
        .insert({
          user_id: user.id,
          name,
          gender,
          mbti,
          proactivity_level: proactivity[0],
          avatar_base64: avatarPreview,
        })
        .select()
        .single();

      if (companionError) throw companionError;

      // 3. Verify companion is readable (RLS may differ between insert/select)
      const { data: verified } = await supabase
        .from("ai_companions")
        .select("id")
        .eq("id", companion.id)
        .single();

      if (!verified) {
        throw new Error("Companion created but not readable - check RLS policies");
      }

      // 4. Sync interests to memories table (so they appear in memory graph)
      if (interestsList.length > 0) {
        await supabase.functions.invoke("sync-interests", {
          body: { user_id: user.id, interests: interestsList, language },
        });
      }

      toast.success(`${name} ${t.onboarding_complete.includes("{}") ? "" : "🐾"}`);
      // 5. Only redirect after verification
      navigate("/chat");
    } catch (error) {
      toast.error(t.toast_save_error, { description: (error as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const genderAnimals = [
    { value: "male", label: t.onboarding_gender_male, Icon: BearIcon },
    { value: "female", label: t.onboarding_gender_female, Icon: BunnyIcon },
    { value: "neutral", label: t.onboarding_gender_neutral, Icon: CatIcon },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      {/* Soft decorative shapes */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
        <div className="absolute bottom-20 right-10 w-40 h-40 bg-primary/5 rounded-full blur-2xl" />
        <div className="absolute top-1/2 left-1/4 w-24 h-24 bg-muted rounded-full blur-xl opacity-50" />
      </div>

      <Card className="w-full max-w-lg relative z-10 border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            {step === 1 ? (
              <Globe className="w-10 h-10 text-primary" />
            ) : (
              <PawIcon className="w-10 h-10 text-primary" />
            )}
          </div>
          <CardTitle className="text-xl text-foreground">{t.onboarding_title}</CardTitle>
          <CardDescription className="text-muted-foreground">
            {t.onboarding_step} {step} / {TOTAL_STEPS}
          </CardDescription>
          {/* Progress bar */}
          <div className="w-full bg-muted rounded-full h-2 mt-4">
            <div
              className="h-2 rounded-full bg-primary transition-all duration-300"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Step 1: Language Selection */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center mb-4">
                <Globe className="w-12 h-12 mx-auto text-primary/80 mb-2" />
                <h3 className="font-semibold text-foreground">{t.onboarding_language_title}</h3>
                <p className="text-sm text-muted-foreground">{t.onboarding_language_description}</p>
              </div>
              <LanguageSelector variant="grid" />
            </div>
          )}

          {/* Step 2: Name and Gender */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center mb-4">
                <BunnyIcon className="w-12 h-12 mx-auto text-primary/80 mb-2" />
                <h3 className="font-semibold text-foreground">{t.onboarding_name_title}</h3>
                <p className="text-sm text-muted-foreground">{t.onboarding_name_description}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="companion-name" className="text-foreground">{t.onboarding_name_label}</Label>
                <Input
                  id="companion-name"
                  placeholder={t.onboarding_name_placeholder}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-center text-lg bg-background border-input"
                />
              </div>
              <div className="space-y-3">
                <Label className="text-foreground">{t.onboarding_gender_label}</Label>
                <RadioGroup
                  value={gender}
                  onValueChange={(v) => setGender(v as typeof gender)}
                  className="grid grid-cols-3 gap-3"
                >
                  {genderAnimals.map(({ value, label, Icon }) => (
                    <div key={value}>
                      <RadioGroupItem
                        value={value}
                        id={value}
                        className="peer sr-only"
                      />
                      <Label
                        htmlFor={value}
                        className="flex flex-col items-center justify-center rounded-xl border-2 border-muted bg-card p-4 hover:bg-muted/50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 [&:has([data-state=checked])]:border-primary cursor-pointer transition-all"
                      >
                        <Icon className="w-10 h-10 text-muted-foreground peer-data-[state=checked]:text-primary mb-2" />
                        <span className="text-sm text-foreground">{label}</span>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            </div>
          )}

          {/* Step 3: MBTI and Proactivity */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center mb-4">
                <CatIcon className="w-12 h-12 mx-auto text-primary/80 mb-2" />
                <h3 className="font-semibold text-foreground">{t.onboarding_mbti_title}</h3>
                <p className="text-sm text-muted-foreground">{t.onboarding_mbti_description}</p>
              </div>
              <div className="space-y-3">
                <Label className="text-foreground">MBTI</Label>
                <div className="grid grid-cols-4 gap-2">
                  {MBTI_TYPES.map((type) => (
                    <Button
                      key={type}
                      variant={mbti === type ? "default" : "outline"}
                      size="sm"
                      onClick={() => setMbti(type)}
                      className={
                        mbti === type 
                          ? "bg-primary text-primary-foreground border-primary" 
                          : "bg-card text-foreground border-input hover:bg-muted"
                      }
                    >
                      {type}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-4">
                <Label className="text-foreground">{t.onboarding_proactivity_label}</Label>
                <div className="px-2">
                  <Slider
                    value={proactivity}
                    onValueChange={setProactivity}
                    min={1}
                    max={5}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground mt-2">
                    <span>{t.onboarding_proactivity_passive}</span>
                    <span>{t.onboarding_proactivity_active}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Appearance */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="text-center mb-4">
                <Sparkles className="w-12 h-12 mx-auto text-primary/80 mb-2" />
                <h3 className="font-semibold text-foreground">{t.onboarding_appearance_title}</h3>
                <p className="text-sm text-muted-foreground">{t.onboarding_appearance_description}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="appearance" className="text-foreground">{t.onboarding_appearance_label}</Label>
                <Textarea
                  id="appearance"
                  placeholder={t.onboarding_appearance_placeholder}
                  value={appearance}
                  onChange={(e) => setAppearance(e.target.value)}
                  className="bg-background border-input min-h-[100px] resize-none"
                />
              </div>
              
              {/* Avatar preview area */}
              <div className="flex flex-col items-center gap-4">
                {avatarPreview ? (
                  <div className="relative">
                    <img
                      src={avatarPreview}
                      alt="Generated pet avatar"
                      className="w-32 h-32 rounded-full object-cover border-4 border-primary/20 shadow-lg"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={generateAvatar}
                      disabled={generatingAvatar}
                      className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-xs"
                    >
                      {generatingAvatar ? <Loader2 className="w-3 h-3 animate-spin" /> : t.onboarding_regenerate}
                    </Button>
                  </div>
                ) : (
                  <div className="w-32 h-32 rounded-full bg-muted/50 border-2 border-dashed border-muted-foreground/30 flex items-center justify-center">
                    {generatingAvatar ? (
                      <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
                    ) : (
                      <PawIcon className="w-12 h-12 text-muted-foreground/50" />
                    )}
                  </div>
                )}
                
                {!avatarPreview && (
                  <Button
                    onClick={generateAvatar}
                    disabled={generatingAvatar || !appearance.trim()}
                    className="bg-primary text-primary-foreground"
                  >
                    {generatingAvatar ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {t.onboarding_generating}
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" />
                        {t.onboarding_generate_avatar}
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Step 5: User Profile */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="text-center mb-4">
                <BearIcon className="w-12 h-12 mx-auto text-primary/80 mb-2" />
                <h3 className="font-semibold text-foreground">{t.onboarding_profile_title}</h3>
                <p className="text-sm text-muted-foreground">{t.onboarding_profile_description}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="display-name" className="text-foreground">{t.onboarding_displayname_label}</Label>
                <Input
                  id="display-name"
                  placeholder={t.onboarding_displayname_placeholder}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="bg-background border-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="interests" className="text-foreground">{t.onboarding_interests_label}</Label>
                <Input
                  id="interests"
                  placeholder={t.onboarding_interests_placeholder}
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  className="bg-background border-input"
                />
              </div>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex gap-3 pt-4">
            {step > 1 && (
              <Button
                variant="outline"
                onClick={() => setStep(step - 1)}
                className="flex-1 bg-card border-input text-foreground hover:bg-muted"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                {t.previous}
              </Button>
            )}
            {step < TOTAL_STEPS ? (
              <Button
                onClick={() => setStep(step + 1)}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={(step === 2 && !name) || (step === 4 && !avatarPreview)}
              >
                {t.next}
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                onClick={handleComplete}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={loading || !displayName}
              >
                {loading ? t.onboarding_creating : t.onboarding_complete.replace("{}", name || "AI")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
