import { useRef, useEffect, forwardRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Brain, User } from "lucide-react";
import ReactMarkdown from "react-markdown";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  emotion?: string;
  created_at: string;
}

interface MessageListProps {
  messages: Message[];
  companionName?: string;
  companionAvatar?: string | null;
  isStreaming?: boolean;
  streamingContent?: string;
}

export const MessageList = forwardRef<HTMLDivElement, MessageListProps>(
  function MessageList(
    { messages, companionName = "AI", companionAvatar, isStreaming, streamingContent },
    ref
  ) {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    }, [messages, streamingContent]);

    return (
      <ScrollArea className="flex-1 px-4" ref={ref}>
        <div ref={scrollRef} className="max-w-3xl mx-auto py-6 space-y-6">
          {messages.length === 0 && !isStreaming && (
            <div className="text-center py-20">
              {companionAvatar ? (
                <div className="w-20 h-20 mx-auto rounded-full overflow-hidden border-4 border-primary/20 shadow-lg mb-4">
                  <img 
                    src={companionAvatar} 
                    alt={companionName}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-16 h-16 mx-auto rounded-2xl gradient-pensieve flex items-center justify-center glow-memory mb-4">
                  <Brain className="w-8 h-8 text-primary-foreground" />
                </div>
              )}
              <h2 className="text-xl font-semibold mb-2">
                嗨，我是 {companionName}
              </h2>
              <p className="text-muted-foreground">
                有什麼想聊的嗎？我會記住我們的對話。
              </p>
            </div>
          )}

          {messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              companionName={companionName}
              companionAvatar={companionAvatar}
            />
          ))}

          {isStreaming && streamingContent && (
            <MessageBubble
              message={{
                id: "streaming",
                role: "assistant",
                content: streamingContent,
                created_at: new Date().toISOString(),
              }}
              companionName={companionName}
              companionAvatar={companionAvatar}
              isStreaming
            />
          )}
        </div>
      </ScrollArea>
    );
  }
);

function MessageBubble({
  message,
  companionName,
  companionAvatar,
  isStreaming,
}: {
  message: Message;
  companionName: string;
  companionAvatar?: string | null;
  isStreaming?: boolean;
}) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <Avatar className={cn("w-8 h-8 shrink-0", !isUser && !companionAvatar && "gradient-pensieve")}>
        {!isUser && companionAvatar ? (
          <AvatarImage src={companionAvatar} alt={companionName} className="object-cover" />
        ) : null}
        <AvatarFallback
          className={cn(!isUser && !companionAvatar && "bg-transparent text-primary-foreground")}
        >
          {isUser ? <User className="w-4 h-4" /> : <Brain className="w-4 h-4" />}
        </AvatarFallback>
      </Avatar>

      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3",
          isUser ? "bg-primary text-primary-foreground" : "bg-muted"
        )}
      >
        {!isUser && (
          <div className="text-xs text-muted-foreground mb-1 font-medium">
            {companionName}
          </div>
        )}
        <div className="text-sm break-words prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0 prose-headings:my-2 prose-pre:my-2 prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none">
          <ReactMarkdown>{message.content}</ReactMarkdown>
          {isStreaming && (
            <span className="inline-block w-2 h-4 ml-1 bg-current animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
}
