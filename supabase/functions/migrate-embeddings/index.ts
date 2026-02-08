import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Generate embedding using new Gemini SDK with 768 dimensions
async function generateEmbedding(
  text: string,
  ai: GoogleGenAI
): Promise<number[] | null> {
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

    const { batch_size = 10, dry_run = false } = await req.json();

    // Find all active memories that don't have entries in memory_embeddings
    const { data: memoriesNeedingEmbeddings, error: fetchError } = await supabase
      .from("memories")
      .select("id, content, entity_type, entity_name")
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(batch_size);

    if (fetchError) {
      throw new Error(`Failed to fetch memories: ${fetchError.message}`);
    }

    // Filter to only those without embeddings in the new table
    const { data: existingEmbeddings } = await supabase
      .from("memory_embeddings")
      .select("memory_id");

    const existingIds = new Set(
      (existingEmbeddings || []).map((e: { memory_id: string }) => e.memory_id)
    );

    const memoriesToMigrate = (memoriesNeedingEmbeddings || []).filter(
      (m: { id: string }) => !existingIds.has(m.id)
    );

    if (memoriesToMigrate.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No memories need migration",
          migrated: 0,
          total_checked: memoriesNeedingEmbeddings?.length || 0,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (dry_run) {
      return new Response(
        JSON.stringify({
          success: true,
          dry_run: true,
          memories_to_migrate: memoriesToMigrate.length,
          sample: memoriesToMigrate.slice(0, 5).map((m: { id: string; content: string }) => ({
            id: m.id,
            content: m.content.substring(0, 50) + "...",
          })),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Migrate embeddings
    const results: Array<{ id: string; success: boolean; error?: string }> = [];

    for (const memory of memoriesToMigrate) {
      try {
        const embedding = await generateEmbedding(memory.content, ai);

        if (!embedding) {
          results.push({ id: memory.id, success: false, error: "Failed to generate embedding" });
          continue;
        }

        // Insert into memory_embeddings table
        const { error: insertError } = await supabase
          .from("memory_embeddings")
          .insert({
            memory_id: memory.id,
            embedding: `[${embedding.join(",")}]`,
            model_version: "gemini-embedding-001-768",
          });

        if (insertError) {
          results.push({ id: memory.id, success: false, error: insertError.message });
        } else {
          results.push({ id: memory.id, success: true });
        }

        // Small delay to avoid rate limiting
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch (err) {
        results.push({
          id: memory.id,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    const successful = results.filter((r) => r.success).length;
    const failed = results.filter((r) => !r.success);

    return new Response(
      JSON.stringify({
        success: true,
        migrated: successful,
        failed: failed.length,
        failed_details: failed,
        total_processed: results.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Migration error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
