import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import { useLanguage } from "@/contexts/language";
import { supabase } from "@/integrations/supabase/client";
import { withTimeout } from "@/lib/withTimeout";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Brain, Map, LogOut, Settings } from "lucide-react";
import { toast } from "sonner";
import { ConversationItem, type Conversation } from "./ConversationItem";

export function ConversationSidebar() {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const { user, signOut } = useAuth();
  const { t } = useLanguage();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConversations = async () => {
    if (!user) return;
    try {
      const { data, error } = await withTimeout(
        supabase
          .from("conversations")
          .select("id, title, updated_at, pinned" as any)
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false }),
        30000
      ) as { data: any[] | null; error: any };

      if (error) {
        console.error("Error fetching conversations:", error);
      } else {
        setConversations(
          (data || []).map((c: any) => ({
            ...c,
            title: c.title || "New Chat",
            pinned: c.pinned ?? false,
          }))
        );
      }
    } catch (error) {
      console.error("Error fetching conversations (timeout or network):", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchConversations();

    const channel = supabase
      .channel("conversations")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations", filter: `user_id=eq.${user.id}` },
        () => fetchConversations()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Sort: pinned first, then by updated_at
  const sortedConversations = useMemo(() => {
    return [...conversations].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [conversations]);

  const createNewConversation = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("conversations")
      .insert({ user_id: user.id })
      .select()
      .single();

    if (error) {
      toast.error(t.error_create_conversation);
    } else {
      navigate(`/chat/${data.id}`);
    }
  };

  const deleteConversation = async (convId: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== convId));

    const { error } = await supabase
      .from("conversations")
      .delete()
      .eq("id", convId);

    if (error) {
      toast.error(t.error_delete_conversation);
      fetchConversations();
    } else {
      toast.success(t.success_delete_conversation);
      if (conversationId === convId) {
        navigate("/chat");
      }
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <div className="w-64 border-r border-border bg-sidebar flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg gradient-pensieve flex items-center justify-center">
            <Brain className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sidebar-foreground">Pensieve</span>
        </div>
        <Button
          onClick={createNewConversation}
          className="w-full gradient-pensieve"
          size="sm"
        >
          <Plus className="w-4 h-4 mr-2" />
          {t.chat_new_conversation}
        </Button>
      </div>

      {/* Conversations list */}
      <ScrollArea className="flex-1 px-2 py-2">
        <div className="space-y-1">
          {loading ? (
            <div className="text-center text-muted-foreground text-sm py-4">
              {t.loading}
            </div>
          ) : sortedConversations.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-4">
              {t.chat_no_conversations}
            </div>
          ) : (
            sortedConversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conversationId === conv.id}
                onDelete={deleteConversation}
                onUpdate={fetchConversations}
              />
            ))
          )}
        </div>
      </ScrollArea>

      {/* Navigation */}
      <div className="p-2 border-t border-sidebar-border space-y-1">
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={() => navigate("/memories")}
        >
          <Map className="w-4 h-4 mr-2" />
          {t.nav_memory_graph}
        </Button>
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={() => navigate("/settings")}
        >
          <Settings className="w-4 h-4 mr-2" />
          {t.nav_settings}
        </Button>
        <Button
          variant="ghost"
          className="w-full justify-start text-destructive hover:text-destructive"
          onClick={handleSignOut}
        >
          <LogOut className="w-4 h-4 mr-2" />
          {t.nav_logout}
        </Button>
      </div>
    </div>
  );
}
