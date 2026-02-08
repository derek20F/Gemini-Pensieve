import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

const SUMMARY_PROMPT = `You are a conversation summarizer. Create a concise but comprehensive summary of the conversation that captures:

1. **Key Topics**: Main subjects discussed
2. **Important Facts**: Any personal information, preferences, or facts shared
3. **Decisions Made**: Any conclusions or decisions reached
4. **Context for Future**: Information that would be useful for continuing the conversation later
5. **Emotional Tone**: The overall mood and dynamics of the conversation

Guidelines:
- Keep the summary under 500 words
- Preserve important names, dates, and specific details
- Use the same language as the conversation
- Focus on information that would help an AI assistant continue the conversation naturally
- Include timestamps or temporal references when relevant

Return ONLY the summary text, no additional formatting.`;

// Generate embedding using new Gemini SDK
async function generateEmbedding(
  text: string,
  ai: GoogleGenAI
): Promise<number[] | null> {
  try {
    const result = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: text,
    });
    return result.embeddings?.[0]?.values || null;
  } catch (error) {
    console.error("Embedding generation error:", error);
    return null;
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

    if (!GOOGLE_API_KEY) throw new Error("GOOGLE_API_KEY is not configured");
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase configuration missing");
    }

    const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { user_id, conversation_id, messages, force_update = false } = await req.json();

    if (!user_id || !conversation_id) {
      throw new Error("user_id and conversation_id are required");
    }

    // Check if we need to update the summary
    const { data: existingSummary } = await supabase
      .from("conversation_summaries")
      .select("*")
      .eq("conversation_id", conversation_id)
      .single();

    const messageCount = messages?.length || 0;
    
    // Only update if:
    // 1. No existing summary, or
    // 2. Force update requested, or
    // 3. At least 5 new messages since last summary
    if (
      existingSummary &&
      !force_update &&
      messageCount - (existingSummary.message_count || 0) < 5
    ) {
      return new Response(
        JSON.stringify({
          success: true,
          updated: false,
          message: "Summary is up to date",
          summary: existingSummary.summary,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!messages || messages.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "No messages provided for summarization",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Format messages for summarization
    const conversationText = messages
      .map((m: Message, idx: number) => {
        const timestamp = m.timestamp ? `[${m.timestamp}] ` : "";
        const role = m.role === "user" ? "User" : "Assistant";
        return `${timestamp}${role}: ${m.content}`;
      })
      .join("\n\n");

    // Include previous summary as context if exists
    let contextPrompt = SUMMARY_PROMPT;
    if (existingSummary?.summary) {
      contextPrompt += `\n\nPrevious summary (update and expand on this):\n${existingSummary.summary}`;
    }

    // Generate summary using new Gemini SDK
    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: contextPrompt + "\n\nConversation:\n" + conversationText,
      config: {
        temperature: 1,
        maxOutputTokens: 1024,
      },
    });

    const summary = result.text;

    if (!summary) {
      throw new Error("Failed to generate summary");
    }

    // Generate embedding for the summary (for semantic retrieval)
    const summaryEmbedding = await generateEmbedding(summary, ai);

    // Estimate token count (rough: ~4 chars per token)
    const tokenCount = Math.ceil(summary.length / 4);

    // Upsert the summary
    const { error: upsertError } = await supabase
      .from("conversation_summaries")
      .upsert(
        {
          user_id,
          conversation_id,
          summary,
          summary_embedding: summaryEmbedding
            ? `[${summaryEmbedding.join(",")}]`
            : null,
          message_count: messageCount,
          token_count: tokenCount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "conversation_id" }
      );

    if (upsertError) {
      console.error("Failed to save summary:", upsertError);
      throw new Error("Failed to save summary");
    }

    console.log(
      `Generated summary for conversation ${conversation_id}: ${tokenCount} tokens`
    );

    return new Response(
      JSON.stringify({
        success: true,
        updated: true,
        summary,
        token_count: tokenCount,
        message_count: messageCount,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Summary generation error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
