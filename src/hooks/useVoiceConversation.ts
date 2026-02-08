import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { useMicrophonePermission } from "./useMicrophonePermission";

interface VoiceConversationOptions {
  language?: string;
  silenceTimeout?: number;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onSpeechEnd?: () => void;
  onError?: (error: string) => void;
}

const SpeechRecognition =
  typeof window !== "undefined"
    ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    : null;

export function useVoiceConversation({
  language = "zh-TW",
  silenceTimeout = 2000,
  onTranscript,
  onSpeechEnd,
  onError,
}: VoiceConversationOptions = {}) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isManualStopRef = useRef(false);
  const isActiveRef = useRef(false);

  // Use the microphone permission hook for platform-specific handling
  const { requestPermission, isIOS, isAppleDevice, isSafari } = useMicrophonePermission();

  // Check for browser support after mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    const hasSpeechRecognition = !!SpeechRecognition;
    const hasSpeechSynthesis = !!window.speechSynthesis;

    setIsSupported(hasSpeechRecognition && hasSpeechSynthesis);

    if (hasSpeechSynthesis) {
      synthRef.current = window.speechSynthesis;
      // Pre-load voices
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Initialize speech recognition
  useEffect(() => {
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      console.log("[Voice] Recognition started");
      setIsListening(true);
      isManualStopRef.current = false;
    };

    recognition.onresult = (event: any) => {
      let interim = "";
      let final = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }

      if (final) {
        setCurrentTranscript((prev) => prev + final);
        setInterimTranscript("");
        onTranscript?.(final, true);

        // Reset silence timer on final result
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
        }

        // Auto-send after silence
        silenceTimerRef.current = setTimeout(() => {
          console.log("[Voice] Silence detected, stopping recognition");
          if (recognitionRef.current && isActiveRef.current) {
            isManualStopRef.current = true;
            recognition.stop();
            onSpeechEnd?.();
          }
        }, silenceTimeout);
      } else {
        setInterimTranscript(interim);
        onTranscript?.(interim, false);
      }
    };

    recognition.onerror = (event: any) => {
      console.error("[Voice] Recognition error:", event.error);

      if (event.error === "not-allowed") {
        const msg = "麥克風權限被拒絕，請在瀏覽器設定中允許麥克風存取";
        toast.error("麥克風權限被拒絕", {
          description: "請在瀏覽器設定中允許麥克風存取",
        });
        onError?.(msg);
        setIsListening(false);
      } else if (event.error === "no-speech") {
        // No speech detected - restart if still active
        console.log("[Voice] No speech detected, restarting...");
        if (!isManualStopRef.current && isActiveRef.current) {
          try {
            setTimeout(() => {
              if (isActiveRef.current) {
                recognition.start();
              }
            }, 100);
          } catch (e) {
            console.error("[Voice] Failed to restart after no-speech:", e);
          }
        }
      } else if (event.error === "aborted") {
        // Intentionally aborted, don't show error
        setIsListening(false);
      } else {
        toast.error("語音辨識錯誤", { description: event.error });
        onError?.(event.error);
        setIsListening(false);
      }
    };

    recognition.onend = () => {
      console.log("[Voice] Recognition ended, manual stop:", isManualStopRef.current);

      if (!isManualStopRef.current && isActiveRef.current) {
        // Auto-restart if not manually stopped and still active
        try {
          setTimeout(() => {
            if (isActiveRef.current && !isSpeaking) {
              console.log("[Voice] Auto-restarting recognition");
              recognition.start();
            }
          }, 100);
        } catch (e) {
          console.error("[Voice] Failed to restart recognition:", e);
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
      if (recognitionRef.current) {
        isManualStopRef.current = true;
        isActiveRef.current = false;
        try {
          recognitionRef.current.abort();
        } catch (e) {
          // Ignore
        }
      }
    };
  }, [language, silenceTimeout, onTranscript, onSpeechEnd, onError, isSpeaking]);

  const startListening = useCallback(async () => {
    if (!SpeechRecognition) {
      toast.error("您的瀏覽器不支援語音輸入", {
        description: "請使用 Chrome 或 Edge 瀏覽器",
      });
      return false;
    }

    try {
      // Use platform-specific permission handling
      const permissionResult = await requestPermission();
      
      if (!permissionResult.granted) {
        return false;
      }
      
      // On iOS Safari, first permission grant interrupts touch flow
      // User needs to tap again to actually start listening
      if (permissionResult.firstTimeGrant) {
        return false;
      }

      // Stop any ongoing speech
      if (synthRef.current && isSpeaking) {
        synthRef.current.cancel();
        setIsSpeaking(false);
      }

      isManualStopRef.current = false;
      isActiveRef.current = true;
      setCurrentTranscript("");
      setInterimTranscript("");

      recognitionRef.current?.start();
      console.log("[Voice] Started listening");
      return true;
    } catch (error) {
      console.error("[Voice] Microphone access error:", error);
      toast.error("無法存取麥克風", {
        description: "請確認麥克風權限已開啟",
      });
      return false;
    }
  }, [isSpeaking, requestPermission]);

  const stopListening = useCallback(() => {
    console.log("[Voice] Stopping listening");
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    isManualStopRef.current = true;
    isActiveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch (e) {
      // Ignore
    }
    setIsListening(false);
    setCurrentTranscript("");
    setInterimTranscript("");
  }, []);

  const speak = useCallback(
    (text: string, options?: { onEnd?: () => void }) => {
      if (!synthRef.current) {
        console.error("[Voice] Speech synthesis not available");
        options?.onEnd?.();
        return;
      }

      // Cancel any ongoing speech
      synthRef.current.cancel();

      const utterance = new SpeechSynthesisUtterance(text);

      // Select voice based on language
      const voices = synthRef.current.getVoices();
      console.log("[Voice] Available voices:", voices.length);

      const langPrefix = language.split("-")[0];
      const preferredVoice =
        voices.find(
          (voice) =>
            voice.lang.startsWith(langPrefix) &&
            (voice.name.includes("Female") || voice.name.includes("女"))
        ) || voices.find((voice) => voice.lang.startsWith(langPrefix));

      if (preferredVoice) {
        console.log("[Voice] Using voice:", preferredVoice.name);
        utterance.voice = preferredVoice;
      }

      utterance.lang = language;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      utterance.onstart = () => {
        console.log("[Voice] Started speaking");
        setIsSpeaking(true);
        // Stop listening while speaking to avoid echo
        if (isListening) {
          isManualStopRef.current = true;
          try {
            recognitionRef.current?.stop();
          } catch (e) {
            // Ignore
          }
        }
      };

      utterance.onend = () => {
        console.log("[Voice] Finished speaking");
        setIsSpeaking(false);
        currentUtteranceRef.current = null;
        options?.onEnd?.();
      };

      utterance.onerror = (event) => {
        console.error("[Voice] Speech synthesis error:", event);
        setIsSpeaking(false);
        currentUtteranceRef.current = null;
        options?.onEnd?.();
      };

      currentUtteranceRef.current = utterance;
      synthRef.current.speak(utterance);
    },
    [language, isListening]
  );

  const stopSpeaking = useCallback(() => {
    console.log("[Voice] Stopping speech");
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsSpeaking(false);
      currentUtteranceRef.current = null;
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const resetTranscript = useCallback(() => {
    setCurrentTranscript("");
    setInterimTranscript("");
  }, []);

  return {
    isListening,
    isSpeaking,
    currentTranscript,
    interimTranscript,
    startListening,
    stopListening,
    toggleListening,
    speak,
    stopSpeaking,
    resetTranscript,
    isSupported,
  };
}
