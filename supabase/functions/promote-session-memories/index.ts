import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ============================================
// Session Memory Promotion Logic
// ============================================
// This function implements multi-level memory like Mem0:
// - Session memories are short-term (24h expiry by default)
// - High-importance session memories get promoted to long-term
// - Access patterns influence promotion decisions

interface SessionMemory {
  id: string;
  user_id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  importance_score: number;
  access_count: number;
  created_at: string;
}

const PROMOTION_PROMPT = `You are a memory importance evaluator. Analyze these session memories and decide which ones should be promoted to long-term memory.

## Promotion Criteria:
1. **Core Identity Facts**: Information about who the user is (name, job, family) - HIGH priority
2. **Stable Preferences**: Things the user consistently prefers - HIGH priority  
3. **Important Events**: Significant life events or experiences - MEDIUM priority
4. **Repeated Topics**: Topics the user brings up multiple times - MEDIUM priority
5. **Trivial/Temporary**: One-time mentions, current mood, temporary situations - LOW priority

## Output Format (JSON):
{
  "promotions": [
    {
      "session_memory_id": "uuid",
      "should_promote": true/false,
      "reasoning": "Brief explanation",
      "adjusted_importance": 0.0-1.0
    }
  ]
}

Only promote memories with adjusted_importance >= 0.7`;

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

    const {
      user_id,
      conversation_id,
      auto_promote_threshold = 0.8, // Auto-promote if importance >= this
      llm_evaluate_threshold = 0.5, // Use LLM to evaluate if importance >= this
      cleanup_expired = true,
    } = await req.json();

    if (!user_id) {
      throw new Error("user_id is required");
    }

    console.log(`Processing session memories for user: ${user_id}`);

    // ============================================
    // 1. Cleanup Expired Session Memories
    // ============================================

    if (cleanup_expired) {
      const { data: expired, error: deleteError } = await supabase
        .from("session_memories")
        .delete()
        .eq("user_id", user_id)
        .eq("is_active", true)
        .lt("expires_at", new Date().toISOString())
        .is("promoted_to_memory_id", null)
        .select("id");

      if (!deleteError && expired) {
        console.log(`Cleaned up ${expired.length} expired session memories`);
      }
    }

    // ============================================
    // 2. Get Session Memories for Evaluation
    // ============================================

    let query = supabase
      .from("session_memories")
      .select("*")
      .eq("user_id", user_id)
      .eq("is_active", true)
      .is("promoted_to_memory_id", null)
      .gte("importance_score", llm_evaluate_threshold)
      .order("importance_score", { ascending: false })
      .limit(20);

    if (conversation_id) {
      query = query.eq("conversation_id", conversation_id);
    }

    const { data: sessionMemories, error: fetchError } = await query;

    if (fetchError) {
      throw new Error(`Failed to fetch session memories: ${fetchError.message}`);
    }

    if (!sessionMemories || sessionMemories.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          promoted: 0,
          message: "No session memories to evaluate",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Evaluating ${sessionMemories.length} session memories for promotion`);

    // ============================================
    // 3. Auto-Promote High Importance Memories
    // ============================================

    const autoPromote = sessionMemories.filter(
      (m) => m.importance_score >= auto_promote_threshold
    );
    const needsEvaluation = sessionMemories.filter(
      (m) => m.importance_score < auto_promote_threshold
    );

    const promotedIds: string[] = [];

    // Auto-promote high importance memories
    for (const mem of autoPromote) {
      try {
        const embedding = await generateEmbedding(mem.content, ai);

        // Create long-term memory
        const { data: newMemory, error: insertError } = await supabase
          .from("memories")
          .insert({
            user_id: mem.user_id,
            content: mem.content,
            entity_type: mem.entity_type,
            entity_name: mem.entity_name,
          })
          .select()
          .single();

        if (insertError) {
          console.error("Failed to create memory:", insertError);
          continue;
        }

        // Add embedding
        if (embedding) {
          await supabase.from("memory_embeddings").insert({
            memory_id: newMemory.id,
            embedding: `[${embedding.join(",")}]`,
          });
        }

        // Mark session memory as promoted
        await supabase
          .from("session_memories")
          .update({
            promoted_to_memory_id: newMemory.id,
            is_active: false,
          })
          .eq("id", mem.id);

        promotedIds.push(mem.id);
        console.log(`Auto-promoted: ${mem.content.substring(0, 50)}...`);
      } catch (err) {
        console.error("Auto-promotion error:", err);
      }
    }

    // ============================================
    // 4. LLM Evaluation for Medium Importance
    // ============================================

    if (needsEvaluation.length > 0) {
      const memoriesForEval = needsEvaluation.map((m) => ({
        session_memory_id: m.id,
        content: m.content,
        entity_type: m.entity_type,
        importance_score: m.importance_score,
        access_count: m.access_count,
      }));

      try {
        const result = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: PROMOTION_PROMPT +
            "\n\nSession memories to evaluate:\n" +
            JSON.stringify(memoriesForEval, null, 2),
          config: {
            temperature: 1,
            maxOutputTokens: 1024,
            responseMimeType: "application/json",
          },
        });

        const responseText = result.text;
        if (responseText) {
          const evaluation = JSON.parse(responseText);

          for (const promo of evaluation.promotions || []) {
            if (promo.should_promote && promo.adjusted_importance >= 0.7) {
              const mem = needsEvaluation.find(
                (m) => m.id === promo.session_memory_id
              );
              if (!mem) continue;

              try {
                const embedding = await generateEmbedding(mem.content, ai);

                // Create long-term memory
                const { data: newMemory, error: insertError } = await supabase
                  .from("memories")
                  .insert({
                    user_id: mem.user_id,
                    content: mem.content,
                    entity_type: mem.entity_type,
                    entity_name: mem.entity_name,
                  })
                  .select()
                  .single();

                if (insertError) continue;

                // Add embedding
                if (embedding) {
                  await supabase.from("memory_embeddings").insert({
                    memory_id: newMemory.id,
                    embedding: `[${embedding.join(",")}]`,
                  });
                }

                // Mark session memory as promoted
                await supabase
                  .from("session_memories")
                  .update({
                    promoted_to_memory_id: newMemory.id,
                    is_active: false,
                  })
                  .eq("id", mem.id);

                promotedIds.push(mem.id);
                console.log(
                  `LLM-promoted: ${mem.content.substring(0, 50)}... (${promo.reasoning})`
                );
              } catch (err) {
                console.error("LLM promotion error:", err);
              }
            }
          }
        }
      } catch (err) {
        console.error("LLM evaluation error:", err);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        evaluated: sessionMemories.length,
        auto_promoted: autoPromote.length,
        llm_evaluated: needsEvaluation.length,
        total_promoted: promotedIds.length,
        promoted_ids: promotedIds,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Session memory promotion error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
