import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import { supabase } from "@/integrations/supabase/client";
import { withTimeout } from "@/lib/withTimeout";
import { ChatLayout } from "@/components/chat/ChatLayout";
import { CenteredChatView } from "@/components/chat/CenteredChatView";
import { Message } from "@/components/chat/MessageList";
import { ChatInput } from "@/components/chat/ChatInput";
import { VoiceConversationMode } from "@/components/chat/VoiceConversationMode";
import { GeminiLiveVoiceMode } from "@/components/chat/GeminiLiveVoiceMode";
import { toast } from "sonner";
import { Loader2, MessageSquare, Phone, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";


interface Companion {
  name: string;
  mbti: string;
  proactivity_level: number;
  avatar_base64: string | null;
}

export default function Chat() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [companion, setCompanion] = useState<Companion | null>(null);
  const [isCompanionLoading, setIsCompanionLoading] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [companionLoadError, setCompanionLoadError] = useState<string | null>(null);
  const [userInterests, setUserInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [chatMode, setChatMode] = useState<"text" | "voice" | "live">("text");

  // Note: Chat history is stored in the messages table directly
  // No separate chat_history table needed
  // Memory extraction is handled async by chat-v2 function

  // Fetch companion info (blocking) and user interests (non-blocking)
  const fetchCompanionAndProfile = useCallback(async () => {
    if (!user) return;

    setIsCompanionLoading(true);
    setCompanionLoadError(null);

    try {
      // 1) Companion is required to render the chat - use reasonable timeout
      const { data: companionData, error: companionError } = await withTimeout(
        supabase
          .from("ai_companions")
          .select("name, mbti, proactivity_level, avatar_base64")
          .eq("user_id", user.id)
          .single(),
        10000,
        "Loading companion timed out"
      );

      if (companionError || !companionData) {
        // No companion found yet (or access denied) -> go onboarding.
        setCompanion(null);
        navigate("/onboarding");
        return;
      }

      setCompanion(companionData);

      // 2) Interests are helpful but should NOT block page load.
      void (async () => {
        try {
          const { data: profileData } = await withTimeout(
            supabase.from("profiles").select("interests").eq("user_id", user.id).single(),
            10000,
            "Loading profile timed out"
          );

          if (profileData?.interests) {
            setUserInterests(profileData.interests);
          }
        } catch (error) {
          console.warn("Profile interests fetch failed:", error);
        }
      })();
    } catch (error) {
      console.error("Error fetching companion/profile:", error);
      setCompanionLoadError((error as Error).message);
      toast.error("載入失敗", { description: (error as Error).message });
    } finally {
      setIsCompanionLoading(false);
    }
  }, [user, navigate]);

  // Initial fetch
  useEffect(() => {
    fetchCompanionAndProfile();
  }, [fetchCompanionAndProfile]);

  // Get access token from session
  useEffect(() => {
    const getAccessToken = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        setAccessToken(session.access_token);
      }
    };
    getAccessToken();

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Refetch when page becomes visible (e.g., returning from Settings)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchCompanionAndProfile();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchCompanionAndProfile]);

  // Fetch messages when conversation changes
  useEffect(() => {
    if (!conversationId || !user) {
      setMessages([]);
      setLoading(false);
      return;
    }

    const fetchMessages = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("messages")
        .select("id, role, content, emotion, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Error fetching messages:", error);
        toast.error("無法載入訊息");
      } else {
        setMessages((data as Message[]) || []);
      }
      setLoading(false);
    };

    fetchMessages();
  }, [conversationId, user]);

  const sendMessage = async (content: string, options?: { skipUI?: boolean }) => {
    if (!user || !companion) return;

    let currentConversationId = conversationId;

    // Create new conversation if needed
    if (!currentConversationId) {
      const newTitle = content.slice(0, 30) + (content.length > 30 ? "..." : "");
      const { data: newConv, error } = await supabase
        .from("conversations")
        .insert({ user_id: user.id, title: newTitle })
        .select()
        .single();

      if (error) {
        toast.error("無法建立對話");
        return;
      }

      currentConversationId = newConv.id;
      navigate(`/chat/${currentConversationId}`, { replace: true });
    } else if (messages.length === 0) {
      // Update title for existing conversation with default name when sending first message
      const newTitle = content.slice(0, 30) + (content.length > 30 ? "..." : "");
      await supabase
        .from("conversations")
        .update({ title: newTitle, updated_at: new Date().toISOString() })
        .eq("id", currentConversationId);
    }

    // Add user message to UI immediately (unless voice mode)
    const userMessage: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content,
      created_at: new Date().toISOString(),
    };
    if (!options?.skipUI) {
      setMessages((prev) => [...prev, userMessage]);
    }

    // Save user message
    const { data: savedUserMsg, error: userMsgError } = await supabase
      .from("messages")
      .insert({
        conversation_id: currentConversationId,
        role: "user",
        content,
      })
      .select()
      .single();

    if (userMsgError) {
      toast.error("無法傳送訊息");
      return;
    }

    // Update with real ID using functional update to get latest state
    if (!options?.skipUI) {
      setMessages((prev) => 
        prev.map((m) => 
          m.id === userMessage.id ? { ...savedUserMsg, role: savedUserMsg.role as "user" | "assistant" } : m
        )
      );
    }

    // Start streaming
    setIsStreaming(true);
    setStreamingContent("");

    try {
      // Use chat-v2 with Mem0-style architecture:
      // - Dual retrieval (vector + entity-centric)
      // - Session memories + long-term memories
      // - Conversation summary context
      // - Async memory extraction (handled by chat-v2)
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-v2`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            conversation_id: currentConversationId,
            user_id: user.id,
            message: content,
            messages: messages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            companion_name: companion.name,
            companion_mbti: companion.mbti,
            user_interests: userInterests,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Chat request failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let fullContent = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);

          if (line.startsWith(":") || line === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              fullContent += delta;
              // Clean citation markers from Gemini's Google Search grounding
              // Removes patterns like [cite: 1], [cite: null], [cite: 2, 3], etc.
              const cleanedContent = fullContent.replace(/\[cite:\s*(?:null|\d+(?:\s*,\s*\d+)*)\]/gi, '');
              setStreamingContent(cleanedContent);
            }
          } catch {
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }

      // Clean citation markers before saving
      const cleanedFinalContent = fullContent.replace(/\[cite:\s*(?:null|\d+(?:\s*,\s*\d+)*)\]/gi, '').trim();

      // Save assistant message
      const { data: savedAssistantMsg } = await supabase
        .from("messages")
        .insert({
          conversation_id: currentConversationId,
          role: "assistant",
          content: cleanedFinalContent,
        })
        .select()
        .single();

      if (savedAssistantMsg) {
        // Add assistant message to state
        // Memory extraction is handled async by chat-v2 function
        if (!options?.skipUI) {
          setMessages(prev => [
            ...prev,
            { ...savedAssistantMsg, role: savedAssistantMsg.role as "user" | "assistant" }
          ]);
        }
      }

      // Return the response for voice mode
      return cleanedFinalContent;
    } catch (error) {
      console.error("Chat error:", error);
      toast.error("對話失敗", { description: (error as Error).message });
      throw error;
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
    }
  };

  // Handle live voice session end - save transcript to memory
  const handleLiveSessionEnd = useCallback(
    async (transcript: { input: string[]; output: string[] }) => {
      if (!user || !conversationId) return;
      if (transcript.input.length === 0 && transcript.output.length === 0) return;

      try {
        // Format transcript as conversation for memory extraction
        const formattedMessages = [];
        const maxLen = Math.max(transcript.input.length, transcript.output.length);

        for (let i = 0; i < maxLen; i++) {
          if (transcript.input[i]) {
            formattedMessages.push({
              role: "user" as const,
              content: transcript.input[i],
            });
          }
          if (transcript.output[i]) {
            formattedMessages.push({
              role: "assistant" as const,
              content: transcript.output[i],
            });
          }
        }

        // Save messages to database
        for (const msg of formattedMessages) {
          await supabase.from("messages").insert({
            conversation_id: conversationId,
            role: msg.role,
            content: msg.content,
          });
        }

        // Trigger memory extraction
        await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/memory-extract-v2`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
            },
            body: JSON.stringify({
              user_id: user.id,
              conversation_id: conversationId,
              messages: formattedMessages,
            }),
          }
        );

        // Refresh messages in UI
        const { data: updatedMessages } = await supabase
          .from("messages")
          .select("id, role, content, emotion, created_at")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true });

        if (updatedMessages) {
          setMessages(updatedMessages as Message[]);
        }

        toast.success("語音對話已儲存", {
          description: "對話記錄和記憶已更新",
        });
      } catch (error) {
        console.error("Failed to save live session:", error);
        toast.error("儲存對話失敗");
      }
    },
    [user, conversationId]
  );

  if (isCompanionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">載入中…</span>
        </div>
      </div>
    );
  }

  if (!companion) {
    if (companionLoadError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background p-6">
          <div className="text-sm text-muted-foreground">載入夥伴資料失敗：{companionLoadError}</div>
          <div className="flex gap-3">
            <Button onClick={fetchCompanionAndProfile}>重試</Button>
            <Button variant="outline" onClick={() => navigate("/auth")}>重新登入</Button>
          </div>
          <Button variant="ghost" onClick={() => navigate("/onboarding")}>前往設定</Button>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background p-6">
        <div className="text-sm text-muted-foreground">尚未完成夥伴設定</div>
        <Button onClick={() => navigate("/onboarding")}>前往設定</Button>
      </div>
    );
  }

  return (
    <ChatLayout>
      <div className="flex-1 flex flex-col min-h-0">
        {/* Tab bar hidden - text mode only */}

        {/* Content area - fills remaining space */}
        {chatMode === "text" && (
          <div className="flex-1 flex flex-col min-h-0">
            <CenteredChatView
              messages={messages}
              companionName={companion.name}
              companionAvatar={companion.avatar_base64}
              isStreaming={isStreaming}
              streamingContent={streamingContent}
            />
            <div className="p-4 border-t border-border/50 bg-background/80 backdrop-blur-sm">
              <div className="max-w-xl mx-auto">
                <ChatInput
                  onSend={sendMessage}
                  disabled={isStreaming || loading}
                  companionName={companion.name}
                />
              </div>
            </div>
          </div>
        )}

        {chatMode === "voice" && (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="max-w-2xl w-full space-y-6">
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-semibold">語音對話模式</h2>
                <p className="text-sm text-muted-foreground">
                  與 {companion.name} 進行即時語音互動，所有對話都會自動保存記憶
                </p>
              </div>
              
              <VoiceConversationMode
                onMessage={(msg) => sendMessage(msg, { skipUI: true })}
                language="zh-TW"
                disabled={loading}
                className="py-8"
              />

              {conversationId && messages.length > 0 && (
                <div className="text-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setChatMode("text")}
                  >
                    查看對話記錄
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {chatMode === "live" && (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="max-w-2xl w-full">
              <GeminiLiveVoiceMode
                userId={user!.id}
                accessToken={accessToken || undefined}
                conversationId={conversationId}
                companionName={companion.name}
                onSessionEnd={handleLiveSessionEnd}
                className="py-8"
              />

              {conversationId && messages.length > 0 && (
                <div className="text-center mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setChatMode("text")}
                  >
                    查看對話記錄
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ChatLayout>
  );
}
