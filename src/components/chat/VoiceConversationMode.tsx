import { useEffect, useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Phone, PhoneOff, Volume2, VolumeX, AlertCircle } from "lucide-react";
import { useVoiceConversation } from "@/hooks/useVoiceConversation";
import { cn } from "@/lib/utils";

interface VoiceConversationModeProps {
  onMessage: (message: string) => Promise<string | void>;
  language?: string;
  disabled?: boolean;
  className?: string;
}

type VoiceState = "idle" | "listening" | "processing" | "speaking" | "error";

export function VoiceConversationMode({
  onMessage,
  language = "zh-TW",
  disabled,
  className,
}: VoiceConversationModeProps) {
  const [isActive, setIsActive] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [accumulatedTranscript, setAccumulatedTranscript] = useState("");

  // Use refs to avoid stale closure issues
  const isActiveRef = useRef(false);
  const processingRef = useRef(false);

  const {
    isListening,
    isSpeaking,
    currentTranscript,
    interimTranscript,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    resetTranscript,
    isSupported,
  } = useVoiceConversation({
    language,
    silenceTimeout: 2000,
    onTranscript: (text, isFinal) => {
      if (isFinal) {
        setAccumulatedTranscript((prev) => prev + text);
      }
    },
    onSpeechEnd: async () => {
      // User finished speaking, process the message
      await handleSpeechEnd();
    },
    onError: (error) => {
      setErrorMessage(error);
      setVoiceState("error");
    },
  });

  const handleSpeechEnd = useCallback(async () => {
    if (processingRef.current) return;

    const fullTranscript = (accumulatedTranscript + currentTranscript).trim();
    console.log("[VoiceMode] Speech ended, transcript:", fullTranscript);

    if (!fullTranscript) {
      // No transcript, resume listening
      if (isActiveRef.current) {
        setAccumulatedTranscript("");
        resetTranscript();
        startListening();
      }
      return;
    }

    processingRef.current = true;
    setVoiceState("processing");

    try {
      const response = await onMessage(fullTranscript);

      if (response && typeof response === "string" && isActiveRef.current) {
        setVoiceState("speaking");
        speak(response, {
          onEnd: () => {
            // After speaking, resume listening if still active
            if (isActiveRef.current) {
              setAccumulatedTranscript("");
              resetTranscript();
              setVoiceState("listening");
              startListening();
            } else {
              setVoiceState("idle");
            }
          },
        });
      } else {
        // No response to speak, resume listening
        if (isActiveRef.current) {
          setAccumulatedTranscript("");
          resetTranscript();
          setVoiceState("listening");
          startListening();
        } else {
          setVoiceState("idle");
        }
      }
    } catch (error) {
      console.error("[VoiceMode] Error:", error);
      setErrorMessage((error as Error).message);
      setVoiceState("error");

      // Try to resume after error
      setTimeout(() => {
        if (isActiveRef.current) {
          setAccumulatedTranscript("");
          resetTranscript();
          setVoiceState("listening");
          setErrorMessage(null);
          startListening();
        }
      }, 2000);
    } finally {
      processingRef.current = false;
    }
  }, [accumulatedTranscript, currentTranscript, onMessage, speak, startListening, resetTranscript]);

  // Sync state with refs
  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

  // Update voice state based on hook state
  useEffect(() => {
    if (!isActive) {
      setVoiceState("idle");
    } else if (isSpeaking) {
      setVoiceState("speaking");
    } else if (isListening) {
      setVoiceState("listening");
    }
  }, [isActive, isListening, isSpeaking]);

  const toggleVoiceMode = async () => {
    if (isActive) {
      // Deactivate
      console.log("[VoiceMode] Deactivating");
      setIsActive(false);
      isActiveRef.current = false;
      stopListening();
      stopSpeaking();
      setAccumulatedTranscript("");
      resetTranscript();
      setVoiceState("idle");
      setErrorMessage(null);
    } else {
      // Activate
      console.log("[VoiceMode] Activating");
      setErrorMessage(null);
      const started = await startListening();
      if (started) {
        setIsActive(true);
        isActiveRef.current = true;
        setAccumulatedTranscript("");
        setVoiceState("listening");
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isActiveRef.current) {
        stopListening();
        stopSpeaking();
      }
    };
  }, [stopListening, stopSpeaking]);

  if (!isSupported) {
    return (
      <div className={cn("flex flex-col items-center gap-4 p-6", className)}>
        <div className="flex items-center gap-2 text-muted-foreground">
          <AlertCircle className="w-5 h-5" />
          <span>您的瀏覽器不支援語音功能</span>
        </div>
        <p className="text-xs text-muted-foreground text-center max-w-xs">
          請使用 Chrome、Edge 或 Safari 瀏覽器以獲得最佳體驗
        </p>
      </div>
    );
  }

  const displayText = accumulatedTranscript + currentTranscript + interimTranscript;
  const showTranscript = isActive && displayText.trim();

  const getStateText = () => {
    switch (voiceState) {
      case "listening":
        return "正在聆聽...";
      case "processing":
        return "思考中...";
      case "speaking":
        return "AI 回應中...";
      case "error":
        return errorMessage || "發生錯誤";
      default:
        return "";
    }
  };

  const getStateIndicator = () => {
    switch (voiceState) {
      case "listening":
        return (
          <>
            <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
            <span>正在聆聽</span>
          </>
        );
      case "processing":
        return (
          <>
            <div className="w-3 h-3 rounded-full bg-yellow-500 animate-pulse" />
            <span>處理中</span>
          </>
        );
      case "speaking":
        return (
          <>
            <Volume2 className="w-5 h-5 animate-pulse" />
            <span>AI 正在說話</span>
          </>
        );
      case "error":
        return (
          <>
            <AlertCircle className="w-5 h-5 text-destructive" />
            <span className="text-destructive">錯誤</span>
          </>
        );
      default:
        return (
          <>
            <VolumeX className="w-5 h-5" />
            <span>等待中</span>
          </>
        );
    }
  };

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      {showTranscript && (
        <div className="w-full max-w-xl p-4 rounded-lg bg-muted/50 border border-border">
          <p className="text-sm text-muted-foreground mb-1">{getStateText()}</p>
          <p className="text-base text-foreground">
            {displayText}
            {voiceState === "listening" && !interimTranscript && (
              <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse rounded-sm" />
            )}
          </p>
        </div>
      )}

      {errorMessage && voiceState === "error" && (
        <div className="w-full max-w-xl p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm">
          {errorMessage}
        </div>
      )}

      <div className="flex items-center gap-4">
        <Button
          onClick={toggleVoiceMode}
          disabled={disabled || voiceState === "processing"}
          size="lg"
          variant={isActive ? "destructive" : "default"}
          className={cn(
            "h-16 w-16 rounded-full transition-all",
            isActive && voiceState === "listening" && "animate-pulse"
          )}
        >
          {isActive ? (
            <PhoneOff className="w-8 h-8" />
          ) : (
            <Phone className="w-8 h-8" />
          )}
        </Button>

        {isActive && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {getStateIndicator()}
          </div>
        )}
      </div>

      {!isActive && (
        <p className="text-xs text-muted-foreground text-center max-w-xs">
          點擊開始語音對話，AI 會聆聽並即時回應
        </p>
      )}
    </div>
  );
}
