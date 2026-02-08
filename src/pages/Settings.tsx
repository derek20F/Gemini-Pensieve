import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import { useLanguage } from "@/contexts/language";
import { supabase } from "@/integrations/supabase/client";
import { withTimeout } from "@/lib/withTimeout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LanguageSelector } from "@/components/settings/LanguageSelector";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Sparkles, Save, User, Heart, Globe } from "lucide-react";

const MBTI_TYPES = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP",
];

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

export default function Settings() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingAvatar, setGeneratingAvatar] = useState(false);

  // User profile state
  const [interests, setInterests] = useState("");

  // Companion state
  const [companionName, setCompanionName] = useState("");
  const [companionGender, setCompanionGender] = useState("");
  const [mbti, setMbti] = useState("");
  const [appearance, setAppearance] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [originalAvatar, setOriginalAvatar] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      setLoading(true);

      try {
        // Fetch profile and companion data in parallel (with longer timeout for Lovable preview)
        const [profileResult, companionResult] = await withTimeout(
          Promise.all([
            supabase.from("profiles").select("*").eq("user_id", user.id).single(),
            supabase.from("ai_companions").select("*").eq("user_id", user.id).single(),
          ]),
          30000
        );

        if (profileResult.data) {
          setInterests(profileResult.data.interests?.join(", ") || "");
        }

        if (companionResult.data) {
          setCompanionName(companionResult.data.name || "");
          setCompanionGender(companionResult.data.gender || "neutral");
          setMbti(companionResult.data.mbti || "ENFJ");
          setAvatarPreview(companionResult.data.avatar_base64 || null);
          setOriginalAvatar(companionResult.data.avatar_base64 || null);
        }
      } catch (error) {
        console.error("Error loading settings:", error);
        toast.error(t.toast_error, { description: (error as Error).message });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, t]);

  const generateAvatar = async () => {
    if (!appearance.trim()) {
      toast.error(t.toast_avatar_error);
      return;
    }
    
    setGeneratingAvatar(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-pet-avatar", {
        body: { appearance, name: companionName, gender: companionGender },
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

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);

    try {
      const interestsArray = interests.split(",").map((i) => i.trim()).filter(Boolean);
      
      // Save to profiles table
      const { error } = await supabase
        .from("profiles")
        .update({
          interests: interestsArray,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) throw error;

      // Sync interests to memory graph
      if (interestsArray.length > 0) {
        const { error: syncError } = await supabase.functions.invoke("sync-interests", {
          body: { user_id: user.id, interests: interestsArray },
        });
        
        if (syncError) {
          console.error("Failed to sync interests to memory:", syncError);
        }
      }

      toast.success(t.toast_interests_updated);
    } catch (error) {
      toast.error(t.toast_save_error, { description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const saveCompanionMbti = async () => {
    if (!user) return;
    setSaving(true);

    try {
      const { error } = await supabase
        .from("ai_companions")
        .update({
          mbti,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) throw error;
      toast.success(t.toast_personality_updated);
    } catch (error) {
      toast.error(t.toast_save_error, { description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const saveCompanionAppearance = async () => {
    if (!user || !avatarPreview) return;
    setSaving(true);

    try {
      const { error } = await supabase
        .from("ai_companions")
        .update({
          avatar_base64: avatarPreview,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) throw error;
      setOriginalAvatar(avatarPreview);
      toast.success(t.toast_appearance_updated);
    } catch (error) {
      toast.error(t.toast_save_error, { description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      {/* Soft decorative shapes */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
        <div className="absolute bottom-20 right-10 w-40 h-40 bg-primary/5 rounded-full blur-2xl" />
      </div>

      <div className="max-w-2xl mx-auto relative z-10">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/chat")}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t.settings_title}</h1>
            <p className="text-sm text-muted-foreground">{t.settings_description}</p>
          </div>
        </div>

        <Tabs defaultValue="interests" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6 bg-muted">
            <TabsTrigger value="interests" className="data-[state=active]:bg-card">
              <User className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">{t.settings_interests_tab}</span>
            </TabsTrigger>
            <TabsTrigger value="mbti" className="data-[state=active]:bg-card">
              <Heart className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">{t.settings_personality_tab}</span>
            </TabsTrigger>
            <TabsTrigger value="appearance" className="data-[state=active]:bg-card">
              <Sparkles className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">{t.settings_appearance_tab}</span>
            </TabsTrigger>
            <TabsTrigger value="language" className="data-[state=active]:bg-card">
              <Globe className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">{t.settings_language_tab}</span>
            </TabsTrigger>
          </TabsList>

          {/* Interests Tab */}
          <TabsContent value="interests">
            <Card className="border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg text-foreground">{t.settings_interests_title}</CardTitle>
                <CardDescription>
                  {t.settings_interests_description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="interests" className="text-foreground">{t.settings_interests_label}</Label>
                  <Input
                    id="interests"
                    placeholder={t.settings_interests_placeholder}
                    value={interests}
                    onChange={(e) => setInterests(e.target.value)}
                    className="bg-background border-input"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t.settings_interests_hint}
                  </p>
                </div>
                <Button
                  onClick={saveProfile}
                  disabled={saving}
                  className="bg-primary text-primary-foreground"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {t.settings_save_interests}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MBTI Tab */}
          <TabsContent value="mbti">
            <Card className="border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg text-foreground">
                  {companionName}{t.settings_personality_title}
                </CardTitle>
                <CardDescription>
                  {t.settings_personality_description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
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
                <Button
                  onClick={saveCompanionMbti}
                  disabled={saving}
                  className="bg-primary text-primary-foreground"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {t.settings_save_personality}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Appearance Tab */}
          <TabsContent value="appearance">
            <Card className="border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg text-foreground">
                  {companionName}{t.settings_appearance_title}
                </CardTitle>
                <CardDescription>
                  {t.settings_appearance_description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Current avatar preview */}
                <div className="flex flex-col items-center gap-4">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Pet avatar"
                      className="w-32 h-32 rounded-full object-cover border-4 border-primary/20 shadow-lg"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-muted/50 border-2 border-dashed border-muted-foreground/30 flex items-center justify-center">
                      <PawIcon className="w-12 h-12 text-muted-foreground/50" />
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="appearance" className="text-foreground">{t.settings_appearance_label}</Label>
                  <Textarea
                    id="appearance"
                    placeholder={t.onboarding_appearance_placeholder}
                    value={appearance}
                    onChange={(e) => setAppearance(e.target.value)}
                    className="bg-background border-input min-h-[100px] resize-none"
                  />
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={generateAvatar}
                    disabled={generatingAvatar || !appearance.trim()}
                    variant="outline"
                    className="flex-1"
                  >
                    {generatingAvatar ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {t.onboarding_generating}
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" />
                        {t.settings_preview_avatar}
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={saveCompanionAppearance}
                    disabled={saving || !avatarPreview || avatarPreview === originalAvatar}
                    className="flex-1 bg-primary text-primary-foreground"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    {t.settings_save_appearance}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Language Tab */}
          <TabsContent value="language">
            <Card className="border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg text-foreground">{t.settings_language_title}</CardTitle>
                <CardDescription>
                  {t.settings_language_description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <LanguageSelector variant="grid" />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
