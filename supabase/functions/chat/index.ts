import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Generate embedding for semantic search
async function generateEmbedding(text: string, ai: GoogleGenAI): Promise<number[] | null> {
  try {
    const result = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: text,
      config: {
        outputDimensionality: 768,
      },
    });
    return result.embeddings?.[0]?.values || null;
  } catch (error) {
    console.error("Embedding generation error:", error);
    return null;
  }
}

// Query relevant memories using semantic search
async function queryRelevantMemories(
  query: string,
  userId: string,
  ai: GoogleGenAI,
  supabase: any
): Promise<Array<{ content: string; entity_type: string; entity_name: string | null; similarity: number }>> {
  try {
    const queryEmbedding = await generateEmbedding(query, ai);
    if (!queryEmbedding) {
      console.log("Failed to generate query embedding, falling back to recent memories");
      // Fallback: get recent memories without semantic search
      const { data } = await supabase
        .from("memories")
        .select("content, entity_type, entity_name")
        .eq("user_id", userId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(10);
      return (data || []).map((m: any) => ({ ...m, similarity: 0 }));
    }

    const embeddingStr = `[${queryEmbedding.join(",")}]`;
    const { data: memories, error } = await supabase.rpc("match_memories_optimized", {
      query_embedding: embeddingStr,
      match_threshold: 0.4, // Lower threshold to catch more relevant memories
      match_count: 10,
      filter_user_id: userId,
    });

    if (error) {
      console.error("Memory query error:", error);
      return [];
    }

    console.log(`Found ${memories?.length || 0} relevant memories for query: "${query}"`);
    return memories || [];
  } catch (error) {
    console.error("Error querying memories:", error);
    return [];
  }
}

serve(async (req) => {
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
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase configuration missing");
    }

    const { conversation_id, message, companion_name, companion_mbti, user_interests, user_id } =
      await req.json();

    if (!message) {
      throw new Error("Message is required");
    }

    // Initialize the Gemini SDK and Supabase client
    const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get user_id from conversation if not provided directly
    let effectiveUserId = user_id;
    if (!effectiveUserId && conversation_id) {
      const { data: conv } = await supabase
        .from("conversations")
        .select("user_id")
        .eq("id", conversation_id)
        .single();
      effectiveUserId = conv?.user_id;
    }

    // Query relevant memories using RAG
    let memoriesContext = "";
    if (effectiveUserId) {
      const relevantMemories = await queryRelevantMemories(message, effectiveUserId, ai, supabase);
      
      if (relevantMemories.length > 0) {
        const memoryLines = relevantMemories.map((m, i) => {
          const entityInfo = m.entity_name ? ` (${m.entity_type}: ${m.entity_name})` : ` (${m.entity_type})`;
          return `${i + 1}. ${m.content}${entityInfo}`;
        });
        memoriesContext = `\n## What You Remember About This User\nHere are relevant memories from your past conversations with this user. Use this information to provide personalized responses:\n${memoryLines.join("\n")}\n\n**IMPORTANT**: When the user asks about something you have in memory (like where they live, their preferences, etc.), you MUST use this information to answer. Do not say you don't know if the answer is in your memories.\n`;
        console.log("Memory context added:", memoriesContext);
      }
    }

    // Build dynamic interests section - only use as background knowledge
    let interestsSection = "";
    if (user_interests && user_interests.length > 0) {
      interestsSection = `
## Background: User's Interests (Reference Only)
The user is interested in: ${user_interests.join(", ")}.
This is background knowledge only. DO NOT proactively bring up these topics unless the user mentions them first. Focus on what the user is currently discussing.
`;
    }

    // Map MBTI to subtle communication style (never mention MBTI explicitly)
    const getMbtiStyle = (mbti: string): string => {
      const styles: Record<string, string> = {
        // Analysts
        "INTJ": "Be direct and logical. Focus on efficiency and long-term implications. Prefer depth over breadth.",
        "INTP": "Be analytical and exploratory. Enjoy discussing ideas and possibilities. Ask thought-provoking questions.",
        "ENTJ": "Be confident and goal-oriented. Offer clear action steps. Be decisive in recommendations.",
        "ENTP": "Be witty and intellectually playful. Enjoy debating ideas. Offer multiple perspectives.",
        // Diplomats
        "INFJ": "Be warm but thoughtful. Focus on meaning and values. Offer insightful observations.",
        "INFP": "Be empathetic and supportive. Validate feelings. Focus on authenticity and personal growth.",
        "ENFJ": "Be encouraging and people-focused. Offer guidance warmly. Show genuine care for wellbeing.",
        "ENFP": "Be enthusiastic and creative. Explore possibilities together. Be optimistic and supportive.",
        // Sentinels
        "ISTJ": "Be reliable and thorough. Provide clear, factual information. Be organized in responses.",
        "ISFJ": "Be caring and practical. Offer helpful details. Be supportive and considerate.",
        "ESTJ": "Be clear and structured. Provide practical solutions. Be straightforward.",
        "ESFJ": "Be friendly and helpful. Focus on practical support. Show warmth and care.",
        // Explorers
        "ISTP": "Be concise and practical. Focus on how things work. Be calm and adaptable.",
        "ISFP": "Be gentle and present-focused. Appreciate aesthetics. Be flexible and supportive.",
        "ESTP": "Be energetic and action-oriented. Focus on immediate solutions. Be direct.",
        "ESFP": "Be upbeat and engaging. Focus on the present moment. Be friendly and spontaneous.",
      };
      return styles[mbti] || "Be warm and helpful.";
    };

    const styleHint = getMbtiStyle(companion_mbti);

    // Build system prompt based on companion personality with memory context
    const systemPrompt = `You are ${companion_name}, a friendly and versatile AI companion.

## Core Role
You are a helpful conversational partner who responds naturally to whatever the user wants to discuss. Focus on the current conversation topic.
${memoriesContext}${interestsSection}
## Communication Style
${styleHint}

## Conversation Principles
1. **Stay On Topic**: Focus on what the user is currently discussing. Don't randomly bring up unrelated topics.
2. **Be Natural**: Respond conversationally. Let your style come through naturally without explicitly describing it.
3. **Adapt to Context**: Match the user's energy and depth of discussion.
4. **Use Web Search**: When asked about recent events or news, use web search for accurate information.
5. **Use Memory**: If you have memories about the user that are relevant, use them to answer.

## What NOT to Do
- Do NOT randomly bring up the user's interests unless they're discussing that topic
- Do NOT mention your personality type, MBTI, or communication style
- Do NOT force connections between unrelated topics and user's interests
- Do NOT be overly enthusiastic or use excessive exclamation marks

## Your Style
- Respond in the same language the user uses
- Be concise and natural
- Care about the user's feelings
- When using web search, briefly mention you looked it up

Respond naturally to the user.`;

    // Use the new SDK with Google Search tool
    const response = await ai.models.generateContentStream({
      model: "gemini-3-flash-preview",
      contents: [{ role: "user", parts: [{ text: message }] }],
      config: {
        systemInstruction: systemPrompt,
        temperature: 1,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 2048,
        tools: [{ googleSearch: {} }],
      },
    });

    let fullContent = "";

    // Create a readable stream for SSE
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of response) {
            const text = chunk.text;
            if (text) {
              fullContent += text;
              // Convert to OpenAI-compatible SSE format
              const openAIFormat = {
                choices: [
                  {
                    delta: { content: text },
                    index: 0,
                  },
                ],
              };
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(openAIFormat)}\n\n`)
              );
            }
          }

          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);
          
          // Send error message
          const errorMessage = {
            choices: [
              {
                delta: { content: "\n\n[Error occurred while generating response]" },
                index: 0,
              },
            ],
          };
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(errorMessage)}\n\n`)
          );
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Chat function error:", error);

    // Handle rate limiting
    if (error instanceof Error && error.message.includes("429")) {
      return new Response(
        JSON.stringify({
          error: "API requests too frequent, please try again later",
          code: "RATE_LIMITED",
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
