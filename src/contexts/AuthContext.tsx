import { useEffect, useState, ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { withTimeout } from "@/lib/withTimeout";
import { AuthContext } from "@/contexts/auth";
import type { AuthContextType } from "@/contexts/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    // Listener for ongoing auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setSession(session);
      setUser(session?.user ?? null);
    });

    /**
     * Root cause of the “stuck on spinner” screen:
     * we were blocking the whole app behind `loading=true` while waiting for
     * `supabase.auth.getSession()`, which can stall in some environments.
     *
     * Fix: unblock UI quickly (soft timeout) and let auth finish in the background.
     */
    const hardUnblockId = window.setTimeout(() => {
      if (!mounted) return;
      console.warn("Auth init is taking too long; unblocking UI.");
      setLoading(false);
    }, 2500);

    // Initial load (controls loading state)
    // Use shorter timeout - if it takes too long, let user try again
    const initializeAuth = async () => {
      try {
        const {
          data: { session },
        } = await withTimeout(supabase.auth.getSession(), 8000, "Auth session check timed out");

        if (!mounted) return;
        setSession(session);
        setUser(session?.user ?? null);
      } catch (error) {
        console.error("Error getting session:", error);
        // On timeout, still allow app to render (user may need to re-login)
      } finally {
        window.clearTimeout(hardUnblockId);
        if (mounted) setLoading(false);
      }
    };

    initializeAuth();

    return () => {
      mounted = false;
      window.clearTimeout(hardUnblockId);
      subscription.unsubscribe();
    };
  }, []);

  const signUp: AuthContextType["signUp"] = async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error as unknown as Error | null };
  };

  const signIn: AuthContextType["signIn"] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as unknown as Error | null };
  };

  const signOut: AuthContextType["signOut"] = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
