import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import { useLanguage } from "@/contexts/language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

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

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error("Request timed out")), ms);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) window.clearTimeout(timeoutId);
  }
}

export default function Auth() {
  const navigate = useNavigate();
  const { user, loading: authLoading, signIn, signUp } = useAuth();
  const { t, setLanguage } = useLanguage();

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // User asked specifically for the Auth page to be English.
  useEffect(() => {
    setLanguage("en");
  }, [setLanguage]);

  // Avoid race conditions: once session exists, redirect away from /auth.
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/chat" replace />;
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await withTimeout(signIn(email, password), 15000);

      if (error) {
        toast.error(t.toast_error, { description: error.message });
        return;
      }

      toast.success(t.toast_success);
      // Redirect will be handled by the user session update (see above).
    } catch (err) {
      toast.error(t.toast_error, { description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await withTimeout(signUp(email, password), 15000);

      if (error) {
        toast.error(t.toast_error, { description: error.message });
        return;
      }

      toast.success(t.toast_success);
      navigate("/onboarding");
    } catch (err) {
      toast.error(t.toast_error, { description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      {/* Soft decorative shapes */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
        <div className="absolute bottom-20 right-10 w-40 h-40 bg-primary/5 rounded-full blur-2xl" />
        <div className="absolute top-1/2 left-1/4 w-24 h-24 bg-muted rounded-full blur-xl opacity-50" />
      </div>

      <Card className="w-full max-w-md relative z-10 border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
            <BunnyIcon className="w-12 h-12 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold text-foreground">Pensieve</CardTitle>
            <CardDescription className="flex items-center justify-center gap-1 mt-1 text-muted-foreground">
              <PawIcon className="w-4 h-4" />
              {t.auth_description}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6 bg-muted">
              <TabsTrigger value="signin" className="data-[state=active]:bg-card">{t.auth_login}</TabsTrigger>
              <TabsTrigger value="signup" className="data-[state=active]:bg-card">{t.auth_signup}</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email" className="text-foreground">{t.auth_email}</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password" className="text-foreground">{t.auth_password}</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="bg-background border-input"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  disabled={loading}
                >
                  {loading ? t.auth_logging_in : t.auth_login}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-email" className="text-foreground">{t.auth_email}</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password" className="text-foreground">{t.auth_password}</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                    className="bg-background border-input"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  disabled={loading}
                >
                  {loading ? t.auth_signing_up : t.auth_signup}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

