import { useState, useRef, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { useMicrophonePermission } from "./useMicrophonePermission";

// WebSocket endpoint for Gemini Live API
const GEMINI_LIVE_WS_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

// Audio configuration
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const AUDIO_CHANNELS = 1;
const BUFFER_SIZE = 4096;

export type GeminiLiveState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "listening"
  | "processing"
  | "speaking"
  | "error";

export interface GeminiLiveConfig {
  /** User ID for fetching memories and companion */
  userId: string;
  /** Access token for API authentication */
  accessToken?: string;
  /** Optional conversation ID to track */
  conversationId?: string;
  /** Callback when transcription is received */
  onTranscript?: (text: string, isInput: boolean) => void;
  /** Callback when the model starts/stops speaking */
  onSpeakingChange?: (isSpeaking: boolean) => void;
  /** Callback when connection state changes */
  onStateChange?: (state: GeminiLiveState) => void;
  /** Callback when session ends with full transcript */
  onSessionEnd?: (transcript: { input: string[]; output: string[] }) => void;
  /** Callback on error */
  onError?: (error: string) => void;
  /** Enable thinking mode (model thinks before speaking) */
  enableThinking?: boolean;
  /** Voice name for TTS */
  voiceName?: string;
}

interface AudioQueueItem {
  data: ArrayBuffer;
  timestamp: number;
}

export function useGeminiLive(config: GeminiLiveConfig) {
  const [state, setState] = useState<GeminiLiveState>("disconnected");
  const [isConnected, setIsConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [inputTranscript, setInputTranscript] = useState("");
  const [outputTranscript, setOutputTranscript] = useState("");
  const [permissionJustGranted, setPermissionJustGranted] = useState(false);

  // Refs for WebSocket and Audio
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioQueueRef = useRef<AudioQueueItem[]>([]);
  const isPlayingRef = useRef(false);
  const transcriptRef = useRef<{ input: string[]; output: string[] }>({
    input: [],
    output: [],
  });

  // Store config in ref to avoid stale closures
  const configRef = useRef(config);
  configRef.current = config;

  // Use the microphone permission hook for platform-specific handling
  const { requestPermission, getAudioConstraints } = useMicrophonePermission();

  // Update state and notify
  const updateState = useCallback((newState: GeminiLiveState) => {
    setState(newState);
    configRef.current.onStateChange?.(newState);
  }, []);

  // Convert Float32Array to PCM16 bytes
  const float32ToPcm16 = useCallback((float32Array: Float32Array): ArrayBuffer => {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buffer;
  }, []);

  // Convert PCM16 bytes to Float32Array for playback
  const pcm16ToFloat32 = useCallback((buffer: ArrayBuffer): Float32Array => {
    const view = new DataView(buffer);
    const float32Array = new Float32Array(buffer.byteLength / 2);
    for (let i = 0; i < float32Array.length; i++) {
      const int16 = view.getInt16(i * 2, true);
      float32Array[i] = int16 / (int16 < 0 ? 0x8000 : 0x7fff);
    }
    return float32Array;
  }, []);

  // Play audio from queue
  const playAudioQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;
    if (!audioContextRef.current) return;

    isPlayingRef.current = true;
    setIsSpeaking(true);
    configRef.current.onSpeakingChange?.(true);

    while (audioQueueRef.current.length > 0) {
      const item = audioQueueRef.current.shift();
      if (!item) continue;

      try {
        const float32Data = pcm16ToFloat32(item.data);
        const audioBuffer = audioContextRef.current.createBuffer(
          1,
          float32Data.length,
          OUTPUT_SAMPLE_RATE
        );
        // Copy data to the audio buffer channel
        const channelData = audioBuffer.getChannelData(0);
        channelData.set(float32Data);

        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        
        await new Promise<void>((resolve) => {
          source.onended = () => resolve();
          source.start();
        });
      } catch (e) {
        console.error("[GeminiLive] Audio playback error:", e);
      }
    }

    isPlayingRef.current = false;
    setIsSpeaking(false);
    configRef.current.onSpeakingChange?.(false);
  }, [pcm16ToFloat32]);

  // Send audio data to WebSocket
  const sendAudioData = useCallback((audioData: ArrayBuffer) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    const base64Audio = btoa(
      String.fromCharCode(...new Uint8Array(audioData))
    );

    wsRef.current.send(
      JSON.stringify({
        realtimeInput: {
          audio: {
            data: base64Audio,
            mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
          },
        },
      })
    );
  }, []);

  // Start microphone capture
  const startMicrophone = useCallback(async () => {
    try {
      // Use platform-optimized audio constraints
      const audioConstraints = getAudioConstraints();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...audioConstraints,
          channelCount: AUDIO_CHANNELS,
          sampleRate: INPUT_SAMPLE_RATE,
        },
      });

      mediaStreamRef.current = stream;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext({
          sampleRate: INPUT_SAMPLE_RATE,
        });
      }

      const source = audioContextRef.current.createMediaStreamSource(stream);
      const processor = audioContextRef.current.createScriptProcessor(
        BUFFER_SIZE,
        AUDIO_CHANNELS,
        AUDIO_CHANNELS
      );

      processor.onaudioprocess = (event) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

        const inputData = event.inputBuffer.getChannelData(0);
        const pcmData = float32ToPcm16(inputData);
        sendAudioData(pcmData);
      };

      source.connect(processor);
      processor.connect(audioContextRef.current.destination);
      processorRef.current = processor;

      console.log("[GeminiLive] Microphone started");
      updateState("listening");
    } catch (error) {
      console.error("[GeminiLive] Microphone error:", error);
      configRef.current.onError?.("無法存取麥克風");
      updateState("error");
    }
  }, [float32ToPcm16, sendAudioData, updateState, getAudioConstraints]);

  // Stop microphone
  const stopMicrophone = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  // Handle WebSocket message
  const handleMessage = useCallback(
    (event: MessageEvent) => {
      try {
        const message = JSON.parse(event.data);

        // Setup complete
        if (message.setupComplete) {
          console.log("[GeminiLive] Setup complete");
          startMicrophone();
          return;
        }

        // Server content
        if (message.serverContent) {
          const content = message.serverContent;

          // Handle interruption (barge-in)
          if (content.interrupted) {
            console.log("[GeminiLive] Interrupted by user");
            audioQueueRef.current = []; // Clear audio queue
            isPlayingRef.current = false;
            setIsSpeaking(false);
          }

          // Handle model turn with audio
          if (content.modelTurn?.parts) {
            for (const part of content.modelTurn.parts) {
              if (part.inlineData?.data) {
                // Decode base64 audio
                const binaryString = atob(part.inlineData.data);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                  bytes[i] = binaryString.charCodeAt(i);
                }
                audioQueueRef.current.push({
                  data: bytes.buffer,
                  timestamp: Date.now(),
                });
                playAudioQueue();
              }
            }
          }

          // Handle input transcription
          if (content.inputTranscription?.text) {
            const text = content.inputTranscription.text;
            setInputTranscript((prev) => prev + text);
            transcriptRef.current.input.push(text);
            configRef.current.onTranscript?.(text, true);
          }

          // Handle output transcription
          if (content.outputTranscription?.text) {
            const text = content.outputTranscription.text;
            setOutputTranscript((prev) => prev + text);
            transcriptRef.current.output.push(text);
            configRef.current.onTranscript?.(text, false);
          }

          // Turn complete
          if (content.turnComplete) {
            console.log("[GeminiLive] Turn complete");
            updateState("listening");
          }
        }

        // Go away (session ending)
        if (message.goAway) {
          console.log("[GeminiLive] Server signaling disconnect:", message.goAway);
        }
      } catch (error) {
        console.error("[GeminiLive] Message parse error:", error);
      }
    },
    [startMicrophone, playAudioQueue, updateState]
  );

  // Connect to Gemini Live API
  const connect = useCallback(async () => {
    if (wsRef.current) {
      console.warn("[GeminiLive] Already connected");
      return;
    }

    // Request microphone permission first with platform-specific handling
    const permissionResult = await requestPermission();
    
    if (!permissionResult.granted) {
      updateState("error");
      return;
    }
    
    // On iOS Safari, first permission grant interrupts touch flow
    // User needs to tap again to actually connect
    if (permissionResult.firstTimeGrant) {
      setPermissionJustGranted(true);
      updateState("disconnected");
      return;
    }
    
    // Clear the flag if user is connecting after permission was granted
    setPermissionJustGranted(false);

    updateState("connecting");
    transcriptRef.current = { input: [], output: [] };
    setInputTranscript("");
    setOutputTranscript("");

    try {
      // Get token/config from backend
      const tokenResponse = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-live-token`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${configRef.current.accessToken || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            user_id: configRef.current.userId,
          }),
        }
      );

      if (!tokenResponse.ok) {
        throw new Error("Failed to get live session token");
      }

      const tokenData = await tokenResponse.json();

      if (!tokenData.success) {
        throw new Error(tokenData.error || "Token creation failed");
      }

      // Determine connection method
      let wsUrl: string;
      let setupMessage: object;

      if (tokenData.fallback && tokenData.apiKey) {
        // Direct API key mode (development)
        wsUrl = `${GEMINI_LIVE_WS_URL}?key=${tokenData.apiKey}`;
        
        // Build generation config with thinking if enabled
        const generationConfig: Record<string, unknown> = {
          responseModalities: ["AUDIO"],
          speechConfig: tokenData.config?.speechConfig,
        };
        
        if (configRef.current.enableThinking) {
          generationConfig.thinkingConfig = {
            thinkingBudget: 1024,
          };
        }

        setupMessage = {
          setup: {
            model: `models/${tokenData.model}`,
            generationConfig,
            systemInstruction: {
              parts: [{ text: tokenData.systemPrompt }],
            },
            realtimeInputConfig: tokenData.realtimeConfig || {
              automaticActivityDetection: {
                disabled: false,
                startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
                endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
                silenceDurationMs: 1000,
              },
              activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            // Enable affective dialog if supported
            ...(tokenData.enableAffectiveDialog && {
              enableAffectiveDialog: true,
            }),
            // Enable proactive audio if supported
            ...(tokenData.enableProactiveAudio && {
              proactivity: {
                proactiveAudio: true,
              },
            }),
          },
        };
      } else {
        // Ephemeral token mode (production)
        wsUrl = `${GEMINI_LIVE_WS_URL}?access_token=${tokenData.token}`;
        setupMessage = {
          setup: {
            model: `models/${tokenData.model}`,
          },
        };
      }

      // Create WebSocket connection
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("[GeminiLive] WebSocket connected");
        setIsConnected(true);
        updateState("connected");
        
        // Send setup message
        ws.send(JSON.stringify(setupMessage));
      };

      ws.onmessage = handleMessage;

      ws.onerror = (event) => {
        console.error("[GeminiLive] WebSocket error:", event);
        configRef.current.onError?.("連線錯誤");
        updateState("error");
      };

      ws.onclose = (event) => {
        console.log("[GeminiLive] WebSocket closed:", event.code, event.reason);
        wsRef.current = null;
        setIsConnected(false);
        stopMicrophone();
        updateState("disconnected");

        // Notify session end with transcript
        configRef.current.onSessionEnd?.(transcriptRef.current);
      };
    } catch (error) {
      console.error("[GeminiLive] Connection error:", error);
      configRef.current.onError?.((error as Error).message);
      updateState("error");
    }
  }, [handleMessage, stopMicrophone, updateState, requestPermission]);

  // Disconnect
  const disconnect = useCallback(() => {
    console.log("[GeminiLive] Disconnecting");
    stopMicrophone();

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    audioQueueRef.current = [];
    setIsConnected(false);
    setIsSpeaking(false);
    updateState("disconnected");

    // Return transcript for memory extraction
    return transcriptRef.current;
  }, [stopMicrophone, updateState]);

  // Send text message (for hybrid mode)
  const sendTextMessage = useCallback((text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn("[GeminiLive] Cannot send text, not connected");
      return;
    }

    wsRef.current.send(
      JSON.stringify({
        clientContent: {
          turns: [{ role: "user", parts: [{ text }] }],
          turnComplete: true,
        },
      })
    );

    transcriptRef.current.input.push(text);
    setInputTranscript((prev) => prev + text);
  }, []);

  // Interrupt model speech (manual barge-in)
  const interrupt = useCallback(() => {
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    setIsSpeaking(false);
    configRef.current.onSpeakingChange?.(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      stopMicrophone();
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [stopMicrophone]);

  return {
    state,
    isConnected,
    isSpeaking,
    inputTranscript,
    outputTranscript,
    permissionJustGranted,
    connect,
    disconnect,
    sendTextMessage,
    interrupt,
  };
}
