import { useState, useRef, useEffect, forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/language";
import { Send, Loader2, Mic, MicOff } from "lucide-react";
import { toast } from "sonner";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  companionName?: string;
}

// Check for browser support
const SpeechRecognition =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

// Map app language codes to Web Speech API BCP-47 locale codes
const langToSpeechLocale: Record<string, string> = {
  en: "en-US",
  zh: "zh-TW",
  hi: "hi-IN",
  es: "es-ES",
  fr: "fr-FR",
  ar: "ar-SA",
  bn: "bn-BD",
  pt: "pt-BR",
  ru: "ru-RU",
  ja: "ja-JP",
};

export const ChatInput = forwardRef<HTMLDivElement, ChatInputProps>(
  function ChatInput({ onSend, disabled, placeholder, companionName }, ref) {
    const [input, setInput] = useState("");
    const [isListening, setIsListening] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const recognitionRef = useRef<any>(null);
    const { t, language } = useLanguage();

    const speechLang = langToSpeechLocale[language] || "en-US";

    const handleSubmit = () => {
      const trimmed = input.trim();
      if (!trimmed || disabled) return;
      onSend(trimmed);
      setInput("");
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      // Skip if IME is composing (e.g., typing Chinese with input method)
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    };

    // Auto-resize textarea
    useEffect(() => {
      const textarea = textareaRef.current;
      if (textarea) {
        textarea.style.height = "auto";
        textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`;
      }
    }, [input]);

    // Initialize speech recognition
    useEffect(() => {
      if (!SpeechRecognition) return;

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = speechLang;

      recognition.onresult = (event: any) => {
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          }
        }

        if (finalTranscript) {
          setInput((prev) => prev + finalTranscript);
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        if (event.error === "not-allowed") {
          toast.error(t.voice_input_mic_denied, {
            description: t.voice_input_mic_denied_desc,
          });
        } else if (event.error !== "aborted") {
          toast.error(t.voice_input_speech_error, { description: event.error });
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;

      return () => {
        if (recognitionRef.current) {
          recognitionRef.current.abort();
        }
      };
    }, [speechLang]);

    // Speech language now auto-follows the user's app language setting

    const toggleListening = async () => {
      if (!SpeechRecognition) {
        toast.error(t.voice_input_browser_unsupported, {
          description: t.voice_input_browser_unsupported_desc,
        });
        return;
      }

      if (isListening) {
        recognitionRef.current?.stop();
        setIsListening(false);
      } else {
        try {
          // Request microphone permission
          await navigator.mediaDevices.getUserMedia({ audio: true });
          recognitionRef.current?.start();
          setIsListening(true);
          toast.info(t.voice_input_start, { description: t.voice_input_start_desc });
        } catch (error) {
          console.error("Microphone access error:", error);
          toast.error(t.voice_input_mic_error, {
            description: t.voice_input_mic_error_desc,
          });
        }
      }
    };

    // Dynamic placeholder based on language
    const dynamicPlaceholder = placeholder || 
      (companionName 
        ? t.chat_say_something.replace("{}", companionName)
        : t.chat_input_placeholder);

    return (
      <div ref={ref} className="border-t border-border bg-background p-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex gap-2 items-end">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={dynamicPlaceholder}
              disabled={disabled}
              className="min-h-[44px] max-h-[150px] resize-none scrollbar-thin"
              rows={1}
            />
            <Button
              onClick={toggleListening}
              disabled={disabled}
              size="icon"
              variant={isListening ? "destructive" : "outline"}
              className={`shrink-0 h-11 w-11 ${isListening ? "animate-pulse" : ""}`}
            >
              {isListening ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={disabled || !input.trim()}
              size="icon"
              className="shrink-0 gradient-pensieve h-11 w-11"
            >
              {disabled ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground text-center mt-2">
            {t.chat_voice_hint}
          </p>
        </div>
      </div>
    );
  }
);
