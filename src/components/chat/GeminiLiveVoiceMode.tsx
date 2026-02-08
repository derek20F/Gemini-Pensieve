import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  Loader2,
  AlertCircle,
  Zap,
  Brain,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGeminiLive, GeminiLiveState } from "@/hooks/useGeminiLive";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";

interface GeminiLiveVoiceModeProps {
  userId: string;
  accessToken?: string;
  conversationId?: string;
  companionName?: string;
  onSessionEnd?: (transcript: { input: string[]; output: string[] }) => void;
  className?: string;
}

export function GeminiLiveVoiceMode({
  userId,
  accessToken,
  conversationId,
  companionName = "AI",
  onSessionEnd,
  className,
}: GeminiLiveVoiceModeProps) {
  const { t } = useLanguage();
  const [showTranscript, setShowTranscript] = useState(false);
  const [connectionTime, setConnectionTime] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const {
    state,
    isConnected,
    isSpeaking,
    inputTranscript,
    outputTranscript,
    permissionJustGranted,
    connect,
    disconnect,
    interrupt,
  } = useGeminiLive({
    userId,
    accessToken,
    conversationId,
    onTranscript: (text, isInput) => {
      console.log(`[Transcript ${isInput ? "IN" : "OUT"}]:`, text);
    },
    onSpeakingChange: (speaking) => {
      console.log("[Speaking]:", speaking);
    },
    onStateChange: (newState) => {
      console.log("[State]:", newState);
      if (newState === "error") {
        setError(t.live_voice_connection_error);
      } else {
        setError(null);
      }
    },
    onSessionEnd: (transcript) => {
      console.log("[Session End]:", transcript);
      onSessionEnd?.(transcript);
    },
    onError: (err) => {
      setError(err);
      toast.error(t.live_voice_error, { description: err });
    },
    enableThinking: true, // Enable thinking mode for better responses
  });

  // Track connection time
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isConnected) {
      setConnectionTime(0);
      interval = setInterval(() => {
        setConnectionTime((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isConnected]);

  // Format time display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Handle connect/disconnect
  const handleToggleConnection = useCallback(async () => {
    if (isConnected) {
      disconnect();
    } else {
      setError(null);
      await connect();
    }
  }, [isConnected, connect, disconnect]);

  // Get state display info
  const getStateInfo = (): {
    icon: React.ReactNode;
    text: string;
    color: string;
  } => {
    // Special case: permission just granted, waiting for user to tap again
    if (permissionJustGranted && state === "disconnected") {
      return {
        icon: <CheckCircle2 className="w-5 h-5" />,
        text: t.live_voice_tap_again,
        color: "text-green-500",
      };
    }
    
    switch (state) {
      case "connecting":
        return {
          icon: <Loader2 className="w-5 h-5 animate-spin" />,
          text: t.live_voice_connecting,
          color: "text-yellow-500",
        };
      case "connected":
        return {
          icon: <Zap className="w-5 h-5" />,
          text: t.live_voice_connected,
          color: "text-green-500",
        };
      case "listening":
        return {
          icon: <Mic className="w-5 h-5 animate-pulse" />,
          text: t.live_voice_listening,
          color: "text-blue-500",
        };
      case "processing":
        return {
          icon: <Brain className="w-5 h-5 animate-pulse" />,
          text: t.live_voice_thinking,
          color: "text-purple-500",
        };
      case "speaking":
        return {
          icon: <Volume2 className="w-5 h-5 animate-pulse" />,
          text: `${companionName} ${t.live_voice_speaking}`,
          color: "text-primary",
        };
      case "error":
        return {
          icon: <AlertCircle className="w-5 h-5" />,
          text: t.live_voice_error,
          color: "text-destructive",
        };
      default:
        return {
          icon: <MicOff className="w-5 h-5" />,
          text: t.live_voice_disconnected,
          color: "text-muted-foreground",
        };
    }
  };

  const stateInfo = getStateInfo();

  return (
    <div className={cn("flex flex-col items-center gap-6", className)}>
      {/* Header with companion name */}
      <div className="text-center space-y-2">
        <h2 className="text-xl font-semibold">
          {t.live_voice_title}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t.live_voice_description} {companionName}
        </p>
      </div>

      {/* Visual feedback circle */}
      <div className="relative">
        {/* Animated rings when active */}
        {isConnected && (
          <>
            <div
              className={cn(
                "absolute inset-0 rounded-full transition-all duration-300",
                isSpeaking
                  ? "animate-ping bg-primary/30"
                  : state === "listening"
                  ? "animate-pulse bg-blue-500/20"
                  : "bg-green-500/10"
              )}
              style={{ transform: "scale(1.5)" }}
            />
            <div
              className={cn(
                "absolute inset-0 rounded-full transition-all duration-500",
                isSpeaking
                  ? "animate-pulse bg-primary/20"
                  : state === "listening"
                  ? "animate-pulse bg-blue-500/10"
                  : ""
              )}
              style={{ transform: "scale(1.25)" }}
            />
          </>
        )}
        
        {/* Animated ring when permission just granted - visual cue to tap again */}
        {permissionJustGranted && !isConnected && (
          <div
            className="absolute inset-0 rounded-full animate-ping bg-green-500/30"
            style={{ transform: "scale(1.3)" }}
          />
        )}

        {/* Main button */}
        <Button
          onClick={handleToggleConnection}
          disabled={state === "connecting"}
          size="lg"
          variant={isConnected ? "destructive" : permissionJustGranted ? "default" : "default"}
          className={cn(
            "h-24 w-24 rounded-full transition-all duration-300 relative z-10",
            isConnected && "shadow-lg",
            isSpeaking && "ring-4 ring-primary/50",
            state === "listening" && "ring-4 ring-blue-500/50",
            permissionJustGranted && !isConnected && "ring-4 ring-green-500/50 shadow-lg shadow-green-500/25"
          )}
        >
          {state === "connecting" ? (
            <Loader2 className="w-10 h-10 animate-spin" />
          ) : isConnected ? (
            <PhoneOff className="w-10 h-10" />
          ) : permissionJustGranted ? (
            <Phone className="w-10 h-10 text-green-500" />
          ) : (
            <Phone className="w-10 h-10" />
          )}
        </Button>
      </div>

      {/* Status indicator */}
      <div className={cn("flex items-center gap-2 text-sm", stateInfo.color)}>
        {stateInfo.icon}
        <span>{stateInfo.text}</span>
        {isConnected && (
          <span className="text-muted-foreground ml-2">
            {formatTime(connectionTime)}
          </span>
        )}
      </div>
      
      {/* Permission granted message - additional visual feedback */}
      {permissionJustGranted && !isConnected && (
        <div className="w-full max-w-md p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-sm text-center">
          <CheckCircle2 className="w-4 h-4 inline-block mr-2 text-green-500" />
          <span className="text-green-600 dark:text-green-400">{t.live_voice_mic_granted}</span>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="w-full max-w-md p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-center">
          <AlertCircle className="w-4 h-4 inline-block mr-2" />
          {error}
        </div>
      )}

      {/* Interrupt button when AI is speaking */}
      {isSpeaking && (
        <Button
          onClick={interrupt}
          variant="outline"
          size="sm"
          className="gap-2"
        >
          <MicOff className="w-4 h-4" />
          {t.live_voice_interrupt} {companionName}
        </Button>
      )}

      {/* Features info */}
      {!isConnected && !permissionJustGranted && (
        <div className="grid grid-cols-3 gap-4 text-center text-xs text-muted-foreground max-w-md">
          <div className="space-y-1">
            <Zap className="w-5 h-5 mx-auto text-yellow-500" />
            <div>{t.live_voice_low_latency}</div>
            <div className="text-[10px]">{t.live_voice_native_audio}</div>
          </div>
          <div className="space-y-1">
            <Mic className="w-5 h-5 mx-auto text-blue-500" />
            <div>{t.live_voice_interruptible}</div>
            <div className="text-[10px]">{t.live_voice_natural_conversation}</div>
          </div>
          <div className="space-y-1">
            <Brain className="w-5 h-5 mx-auto text-purple-500" />
            <div>{t.live_voice_thinking_mode}</div>
            <div className="text-[10px]">{t.live_voice_deep_response}</div>
          </div>
        </div>
      )}

      {/* Transcript toggle */}
      {isConnected && (inputTranscript || outputTranscript) && (
        <div className="w-full max-w-md space-y-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowTranscript(!showTranscript)}
            className="w-full text-xs"
          >
            {showTranscript ? t.live_voice_hide_transcript : t.live_voice_show_transcript}
          </Button>

          {showTranscript && (
            <div className="p-4 rounded-lg bg-muted/50 border border-border space-y-3 max-h-48 overflow-y-auto">
              {inputTranscript && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">
                    {t.live_voice_you_said}
                  </div>
                  <div className="text-sm">{inputTranscript}</div>
                </div>
              )}
              {outputTranscript && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">
                    {companionName}:
                  </div>
                  <div className="text-sm">{outputTranscript}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Disclaimer */}
      {!isConnected && !permissionJustGranted && (
        <p className="text-xs text-muted-foreground text-center max-w-xs">
          {t.live_voice_disclaimer}
        </p>
      )}
    </div>
  );
}
