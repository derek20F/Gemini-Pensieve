import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ============================================
// Type Definitions
// ============================================

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

interface Memory {
  id: string;
  content: string;
  entity_type?: string;
  entity_name?: string;
  similarity?: number;
  retrieval_method?: string;
}

interface EntityRelationship {
  source_entity: string;
  relationship_type: string;
  target_entity: string;
  relationship_text: string;
}

// ============================================
// Helper Functions
// ============================================

async function generateEmbedding(
  text: string,
  ai: GoogleGenAI
): Promise<number[] | null> {
  try {
    const result = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: text,
      config: {
        outputDimensionality: 768, // CRITICAL: Match stored embedding dimensions
      },
    });
    return result.embeddings?.[0]?.values || null;
  } catch (error) {
    console.error("Embedding generation error:", error);
    return null;
  }
}

// Query memories using the enhanced v2 function
async function queryMemories(
  supabaseUrl: string,
  serviceKey: string,
  userId: string,
  query: string,
  conversationId?: string
): Promise<{
  memories: Memory[];
  sessionMemories: Memory[];
  relationships: EntityRelationship[];
  temporalHint?: string;
}> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/query-memories-v2`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        query,
        user_id: userId,
        conversation_id: conversationId,
        retrieval_method: "dual",
        include_session_memories: true,
        include_graph: true,
        match_threshold: 0.5,
        match_count: 10,
      }),
    });

    const result = await response.json();

    if (result.success) {
      return {
        memories: result.memories || [],
        sessionMemories: result.session_memories || [],
        relationships: result.entity_relationships || [],
        temporalHint: result.temporal_hint,
      };
    }

    console.error("Query memories failed:", result.error);
    return { memories: [], sessionMemories: [], relationships: [], temporalHint: undefined };
  } catch (error) {
    console.error("Query memories error:", error);
    return { memories: [], sessionMemories: [], relationships: [], temporalHint: undefined };
  }
}

// Get conversation summary
async function getConversationSummary(
  supabase: any,
  conversationId: string
): Promise<string | null> {
  try {
    const { data } = await supabase
      .from("conversation_summaries")
      .select("summary")
      .eq("conversation_id", conversationId)
      .single();

    return data?.summary || null;
  } catch {
    return null;
  }
}

// Trigger summary generation (awaited to keep function alive)
async function triggerSummaryGeneration(
  supabaseUrl: string,
  serviceKey: string,
  userId: string,
  conversationId: string,
  messages: Message[]
): Promise<void> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/generate-summary`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        user_id: userId,
        conversation_id: conversationId,
        messages,
      }),
    });
    await response.text(); // Consume body to prevent resource leaks
    console.log("Summary generation completed");
  } catch (error) {
    console.error("Summary generation error:", error);
  }
}

// Trigger memory extraction (awaited to keep function alive in Deno Deploy)
async function triggerMemoryExtraction(
  supabaseUrl: string,
  serviceKey: string,
  userId: string,
  conversationId: string,
  messages: Message[]
): Promise<void> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/memory-extract-v2`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        user_id: userId,
        conversation_id: conversationId,
        messages,
        memory_level: "user",
        recency_window: 10,
        async_mode: false,
      }),
    });
    const result = await response.text(); // Consume body to prevent resource leaks
    console.log("Memory extraction completed:", result.substring(0, 200));
  } catch (error) {
    console.error("Memory extraction trigger error:", error);
  }
}

// Format memories for the system prompt
function formatMemoriesForPrompt(
  memories: Memory[],
  sessionMemories: Memory[],
  relationships: EntityRelationship[],
  temporalHint?: string
): string {
  const parts: string[] = [];

  // Add temporal guidance if there are potentially conflicting memories
  if (temporalHint) {
    parts.push(`## Memory Guidance\n${temporalHint}`);
  }

  if (memories.length > 0) {
    const memoryList = memories
      .map((m) => `- ${m.content}`)
      .join("\n");
    parts.push(`## User Memories (Long-term)\n${memoryList}`);
  }

  if (sessionMemories.length > 0) {
    const sessionList = sessionMemories
      .map((m) => `- ${m.content}`)
      .join("\n");
    parts.push(`## Current Session Context\n${sessionList}`);
  }

  if (relationships.length > 0) {
    const relList = relationships
      .map((r) => `- ${r.source_entity} ${r.relationship_type} ${r.target_entity}`)
      .join("\n");
    parts.push(`## User Knowledge Graph\n${relList}`);
  }

  if (parts.length === 0) {
    return "";
  }

  return "\n\n---\n# What You Know About This User\n" + parts.join("\n\n");
}

// ============================================
// Main Handler
// ============================================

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

    const {
      conversation_id,
      user_id,
      message,
      messages = [], // Full conversation history
      companion_name = "Pensieve",
      companion_mbti = "INFJ",
      user_interests = [],
    } = await req.json();

    if (!message) {
      throw new Error("Message is required");
    }

    // Initialize clients
    const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // ============================================
    // Memory Retrieval (Mem0-style)
    // ============================================

    let memoryContext = "";
    let conversationSummary = "";

    if (user_id) {
      // 1. Get conversation summary (global context like Mem0)
      if (conversation_id) {
        conversationSummary = (await getConversationSummary(supabase, conversation_id)) || "";
      }

      // 2. Query memories using dual retrieval (vector + entity-centric like Mem0g)
      const { memories, sessionMemories, relationships, temporalHint } = await queryMemories(
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY,
        user_id,
        message,
        conversation_id
      );

      // 3. Format memories for the prompt (includes temporal guidance)
      memoryContext = formatMemoriesForPrompt(memories, sessionMemories, relationships, temporalHint);

      console.log(
        `Retrieved ${memories.length} memories, ${sessionMemories.length} session memories, ${relationships.length} relationships`
      );
    }

    // ============================================
    // Build System Prompt
    // ============================================

    // Build dynamic interests section - only use as background knowledge, not to force into conversation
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

    // Include conversation summary in system prompt
    let summarySection = "";
    if (conversationSummary) {
      summarySection = `\n## Conversation Summary\n${conversationSummary}\n`;
    }

    const systemPrompt = `You are ${companion_name}, a friendly and versatile AI companion.

## Core Role
You are a helpful conversational partner who responds naturally to whatever the user wants to discuss. Focus on the current conversation topic.
${interestsSection}${summarySection}${memoryContext}
## Communication Style
${styleHint}

## Conversation Principles
1. **Stay On Topic**: Focus on what the user is currently discussing. Don't randomly bring up unrelated topics.
2. **Be Natural**: Respond conversationally. Let your style come through naturally without explicitly describing it.
3. **Adapt to Context**: Match the user's energy and depth of discussion.
4. **Use Web Search**: When asked about recent events or news, use web search for accurate information.
5. **Use Memory Naturally**: If you know something about the user that's relevant, incorporate it naturally without explicitly saying "I remember...".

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

    // ============================================
    // Generate Response with Streaming
    // ============================================

    // Build conversation history for context
    const chatHistory = messages.slice(-10).map((m: Message) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    }));

    // Add current message
    chatHistory.push({
      role: "user",
      parts: [{ text: message }],
    });

    const result = await ai.models.generateContentStream({
      model: "gemini-3-flash-preview",
      contents: chatHistory,
      config: {
        systemInstruction: systemPrompt,
        temperature: 1,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 2048,
        tools: [{ googleSearch: {} }],
      },
    });

    // ============================================
    // Async Memory Operations (Fire and Forget)
    // ============================================

    // Note: Summary and memory extraction are triggered after streaming completes
    // to ensure the full AI response is available for extraction

    // ============================================
    // Stream Response
    // ============================================

    const encoder = new TextEncoder();
    let fullResponse = "";

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of result) {
            const text = chunk.text;
            if (text) {
              fullResponse += text;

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

          // Note: In the new SDK, grounding metadata is available on each chunk
          // For now, we skip grounding metadata extraction as the new SDK has different patterns

          // Send [DONE] first so client can finalize UI immediately
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));

          // Now await memory extraction and summary - keeps the Deno function alive
          // The client already has all streamed text, so this doesn't affect UX
          if (user_id && conversation_id && fullResponse) {
            const completeMessages = [
              ...messages,
              { role: "user", content: message },
              { role: "assistant", content: fullResponse },
            ];

            // Run summary and extraction in parallel
            await Promise.allSettled([
              triggerSummaryGeneration(
                SUPABASE_URL!,
                SUPABASE_SERVICE_ROLE_KEY!,
                user_id,
                conversation_id,
                completeMessages
              ),
              triggerMemoryExtraction(
                SUPABASE_URL!,
                SUPABASE_SERVICE_ROLE_KEY!,
                user_id,
                conversation_id,
                completeMessages
              ),
            ]);
          }

          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);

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
