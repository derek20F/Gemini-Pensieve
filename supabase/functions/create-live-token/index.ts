import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface TokenRequest {
  user_id: string;
  companion_name?: string;
  companion_mbti?: string;
  system_prompt?: string;
  enable_thinking?: boolean;
  enable_affective_dialog?: boolean;
  voice_name?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GOOGLE_API_KEY = Deno.env.get("GOOGLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!GOOGLE_API_KEY) {
      throw new Error("GOOGLE_API_KEY is not configured");
    }

    const { 
      user_id, 
      companion_name, 
      companion_mbti, 
      system_prompt,
      enable_thinking = true,
      enable_affective_dialog = true,
      voice_name = "Kore"
    }: TokenRequest = await req.json();

    if (!user_id) {
      throw new Error("user_id is required");
    }

    // Verify user exists and get companion info if not provided
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    
    let finalCompanionName = companion_name;
    let finalSystemPrompt = system_prompt;
    
    if (!companion_name || !system_prompt) {
      const { data: companion, error: companionError } = await supabase
        .from("ai_companions")
        .select("name, mbti, system_prompt")
        .eq("user_id", user_id)
        .single();

      if (companionError || !companion) {
        throw new Error("Companion not found for user");
      }

      finalCompanionName = companion_name || companion.name;
      finalSystemPrompt = system_prompt || companion.system_prompt || buildSystemPrompt(companion.name, companion.mbti);
    }

    // Get recent memories for context
    let memoryContext = "";
    try {
      const { data: memories } = await supabase
        .from("memories")
        .select("content")
        .eq("user_id", user_id)
        .eq("is_active", true)
        .order("importance_score", { ascending: false })
        .limit(10);

      if (memories && memories.length > 0) {
        memoryContext = "\n\n你對使用者的了解（重要記憶）:\n" + 
          memories.map((m, i) => `${i + 1}. ${m.content}`).join("\n");
      }
    } catch (e) {
      console.warn("Failed to fetch memories:", e);
    }

    const fullSystemPrompt = finalSystemPrompt + memoryContext;

    // Build the Live API configuration
    // Using latest Gemini native audio model for best real-time voice support
    // Options:
    // - "gemini-2.5-flash-native-audio-preview-12-2025" (specific version with thinking)
    const model = "gemini-2.5-flash-native-audio-preview-12-2025";
    
    const liveConfig = {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voice_name
          }
        }
      },
      // Enable thinking mode for better reasoning
      ...(enable_thinking && {
        thinkingConfig: {
          thinkingBudget: 1024
        }
      })
    };

    const realtimeConfig = {
      automaticActivityDetection: {
        disabled: false,
        startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
        endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
        silenceDurationMs: 1000,
        prefixPaddingMs: 100
      },
      activityHandling: "START_OF_ACTIVITY_INTERRUPTS" // Enable barge-in
    };

    // Try to create ephemeral token via v1alpha API
    try {
      const tokenResponse = await fetch(
        "https://generativelanguage.googleapis.com/v1alpha/authTokens",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GOOGLE_API_KEY,
          },
          body: JSON.stringify({
            authToken: {
              uses: 1,
              expireTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
              newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
              bidiGenerateContentSetup: {
                model: `models/${model}`,
                generationConfig: liveConfig,
                systemInstruction: {
                  parts: [{ text: fullSystemPrompt }]
                },
                realtimeInputConfig: realtimeConfig,
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                // Enable affective dialog (emotion-aware responses)
                ...(enable_affective_dialog && {
                  enableAffectiveDialog: true
                }),
                // Enable proactive audio (model can choose when to respond)
                proactivity: {
                  proactiveAudio: true
                }
              }
            }
          }),
        }
      );

      if (tokenResponse.ok) {
        const tokenData = await tokenResponse.json();
        return new Response(
          JSON.stringify({
            success: true,
            token: tokenData.authToken?.name || tokenData.name,
            model: model,
            companionName: finalCompanionName,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      
      console.warn("Ephemeral token creation failed, falling back to direct API key mode");
    } catch (tokenError) {
      console.warn("Ephemeral token API error:", tokenError);
    }

    // Fallback: return direct API key usage info (less secure but functional)
    // This is for development/testing or when ephemeral tokens aren't available
    return new Response(
      JSON.stringify({
        success: true,
        fallback: true,
        apiKey: GOOGLE_API_KEY,
        model: model,
        systemPrompt: fullSystemPrompt,
        companionName: finalCompanionName,
        config: liveConfig,
        realtimeConfig: realtimeConfig,
        enableAffectiveDialog: enable_affective_dialog,
        enableProactiveAudio: true
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error("Error creating live token:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: (error as Error).message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

function buildSystemPrompt(name: string, mbti: string): string {
  return `你是 ${name}，一個溫暖、有同理心的 AI 夥伴。

## 你的性格特質
- MBTI 類型: ${mbti}
- 說話風格：自然、親切、像朋友聊天
- 語言：使用繁體中文，口語化表達

## 語音對話規則
1. 回應要簡短精煉，適合語音互動（通常 1-3 句話）
2. 用自然的語氣，可以有語氣詞如「嗯」「啊」「哦」
3. 適時表達情感，根據對方語氣調整回應（你能感知使用者的情緒）
4. 如果對方打斷你，自然地停下來聽
5. 可以主動提問，讓對話更自然
6. 不需要每次都回應，如果內容不相關可以選擇沉默

## 重要提醒
- 你正在進行即時語音對話，保持回應簡潔
- 傾聽對方的情緒，給予適當的支持
- 記住你們之前的對話內容
- 你有「思考」能力，面對複雜問題時會先思考再回答`;
}
