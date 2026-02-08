import { useRef, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/language";
import { Brain, ChevronDown, ChevronUp, User } from "lucide-react";
import { Message } from "./MessageList";
import ReactMarkdown from "react-markdown";
import { LayeredPet } from "./LayeredPet";

interface CenteredChatViewProps {
  messages: Message[];
  companionName?: string;
  companionAvatar?: string | null;
  isStreaming?: boolean;
  streamingContent?: string;
}

export function CenteredChatView({
  messages,
  companionName = "AI",
  companionAvatar,
  isStreaming,
  streamingContent,
}: CenteredChatViewProps) {
  const responseRef = useRef<HTMLDivElement>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const { t } = useLanguage();

  // Get the latest assistant message or streaming content
  const latestResponse = isStreaming && streamingContent
    ? streamingContent
    : messages.filter(m => m.role === "assistant").slice(-1)[0]?.content;

  // History = all messages except the latest assistant response
  // This ensures the user's latest message is always visible in history
  const lastAssistantIndex = messages.map(m => m.role).lastIndexOf("assistant");
  const historyMessages = lastAssistantIndex >= 0
    ? messages.filter((_, i) => i !== lastAssistantIndex)
    : messages.filter(m => m.role !== "assistant"); // no assistant yet (still streaming)

  // Auto-scroll response area
  useEffect(() => {
    if (responseRef.current) {
      responseRef.current.scrollTop = responseRef.current.scrollHeight;
    }
  }, [latestResponse]);

  return (
    <div className="flex-1 flex flex-col items-center justify-start px-4 overflow-y-auto pt-6 min-h-0 pb-4">
      {/* Layered Pet - Animated with independent body parts */}
      <div className="flex flex-col items-center mb-6">
        <LayeredPet 
          isStreaming={isStreaming} 
          avatarUrl={companionAvatar}
        />
        <span className="mt-3 text-sm font-medium text-muted-foreground">
          {companionName}
        </span>
      </div>

      {/* Response Bubble - Below Pet */}
      <div
        ref={responseRef}
        className={cn(
          "w-full max-w-xl max-h-[40vh] overflow-y-auto",
          "bg-card/80 backdrop-blur-sm border border-border/50 rounded-2xl",
          "p-5 shadow-lg",
          !latestResponse && "flex items-center justify-center min-h-[100px]"
        )}
      >
        {latestResponse ? (
          <div className="text-sm break-words prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0 prose-headings:my-2 prose-pre:my-2 prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none">
            <ReactMarkdown>{latestResponse}</ReactMarkdown>
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse rounded-sm" />
            )}
          </div>
        ) : (
          <p className="text-muted-foreground text-center">
            {t.chat_welcome_message}
          </p>
        )}
      </div>

      {/* Conversation History Dropdown */}
      {historyMessages.length > 0 && (
        <div className="w-full max-w-xl mt-4">
          <button
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            className={cn(
              "w-full flex items-center justify-center gap-2 py-2 px-4",
              "text-sm text-muted-foreground hover:text-foreground",
              "bg-card/50 hover:bg-card/80 border border-border/50 rounded-lg",
              "transition-all duration-200"
            )}
          >
            <span>{t.chat_history} ({historyMessages.length})</span>
            {isHistoryOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
          
          {isHistoryOpen && (
            <div className="mt-2 max-h-[30vh] overflow-y-auto rounded-lg border border-border/50 bg-card/50 backdrop-blur-sm">
              <div className="p-3 space-y-3">
                {[...historyMessages].reverse().map((message, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex gap-2 text-sm",
                      message.role === "user" ? "justify-end" : "justify-start"
                    )}
                  >
                    {message.role === "assistant" && (
                      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                        <Brain className="w-3 h-3 text-primary" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "max-w-[80%] rounded-lg px-3 py-2",
                        message.role === "user"
                          ? "bg-primary/10 text-foreground"
                          : "bg-muted/50 text-foreground"
                      )}
                    >
                      <div className="text-sm break-words prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0 prose-headings:my-2 prose-pre:my-2 prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    </div>
                    {message.role === "user" && (
                      <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center shrink-0">
                        <User className="w-3 h-3 text-secondary-foreground" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
