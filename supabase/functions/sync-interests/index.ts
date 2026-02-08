import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Generate embedding using Gemini with 768 dimensions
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

// Find existing memory by entity_name (exact match for interests)
async function findMemoryByEntityName(
  supabase: any,
  userId: string,
  entityName: string
): Promise<{ id: string; content: string } | null> {
  const { data, error } = await supabase
    .from("memories")
    .select("id, content")
    .eq("user_id", userId)
    .eq("entity_type", "preference")
    .eq("entity_name", entityName)
    .eq("is_active", true)
    .limit(1)
    .single();

  if (error || !data) {
    return null;
  }

  return data;
}

// Find and deactivate similar interest memories (duplicates from conversation extraction)
async function deactivateSimilarInterestMemories(
  supabase: any,
  userId: string,
  entityName: string,
  keepMemoryId: string
): Promise<number> {
  // Find all active preference memories with the same entity_name or containing the interest term
  const { data: duplicates, error } = await supabase
    .from("memories")
    .select("id")
    .eq("user_id", userId)
    .eq("entity_type", "preference")
    .eq("is_active", true)
    .neq("id", keepMemoryId)
    .or(`entity_name.eq.${entityName},content.ilike.%${entityName}%`);

  if (error || !duplicates || duplicates.length === 0) {
    return 0;
  }

  // Deactivate duplicates
  const duplicateIds = duplicates.map((d: { id: string }) => d.id);
  
  const { error: updateError } = await supabase
    .from("memories")
    .update({ is_active: false })
    .in("id", duplicateIds);

  if (updateError) {
    console.error("Error deactivating duplicates:", updateError);
    return 0;
  }

  console.log(`Deactivated ${duplicateIds.length} duplicate memories for interest: ${entityName}`);
  return duplicateIds.length;
}

// Find similar memories using vector similarity (fallback)
async function findSimilarMemory(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold = 0.80
): Promise<{ id: string; content: string; similarity: number } | null> {
  const embeddingStr = `[${embedding.join(",")}]`;
  
  const { data, error } = await supabase.rpc("match_memories_optimized", {
    query_embedding: embeddingStr,
    match_threshold: threshold,
    match_count: 1,
    filter_user_id: userId,
  });

  if (error || !data || data.length === 0) {
    return null;
  }

  return data[0];
}

// Localized interest templates
const INTEREST_TEMPLATES: Record<string, { prefix: string; suffix: string }> = {
  en: { prefix: "User is interested in", suffix: "" },
  zh: { prefix: "用戶對", suffix: "感興趣" },
  hi: { prefix: "उपयोगकर्ता को रुचि है", suffix: "" },
  es: { prefix: "El usuario está interesado en", suffix: "" },
  fr: { prefix: "L'utilisateur s'intéresse à", suffix: "" },
  ar: { prefix: "المستخدم مهتم بـ", suffix: "" },
  bn: { prefix: "ব্যবহারকারী আগ্রহী", suffix: "" },
  pt: { prefix: "O usuário está interessado em", suffix: "" },
  ru: { prefix: "Пользователь интересуется", suffix: "" },
  ja: { prefix: "ユーザーは", suffix: "に興味があります" },
};

function formatInterestContent(interest: string, language: string): string {
  const template = INTEREST_TEMPLATES[language] || INTEREST_TEMPLATES.en;
  if (template.suffix) {
    return `${template.prefix} ${interest} ${template.suffix}`;
  }
  return `${template.prefix} ${interest}`;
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

    const { user_id, interests, language = "en" } = await req.json();

    if (!user_id || !interests) {
      throw new Error("user_id and interests are required");
    }

    const memoriesProcessed: string[] = [];
    let duplicatesDeactivated = 0;

    for (const interest of interests) {
      if (!interest || interest.trim() === "") continue;

      const trimmedInterest = interest.trim();
      const memoryContent = formatInterestContent(trimmedInterest, language);

      // Generate embedding for this interest
      const embedding = await generateEmbedding(memoryContent, ai);
      
      if (!embedding) {
        console.error(`Failed to generate embedding for: ${trimmedInterest}`);
        continue;
      }

      // STEP 1: Check if memory with same entity_name already exists (exact match)
      let existingMemory = await findMemoryByEntityName(supabase, user_id, trimmedInterest);

      // STEP 2: If not found by entity_name, check by vector similarity
      if (!existingMemory) {
        const similarMemory = await findSimilarMemory(supabase, user_id, embedding, 0.80);
        if (similarMemory) {
          existingMemory = { id: similarMemory.id, content: similarMemory.content };
        }
      }

      let canonicalMemoryId: string;

      if (existingMemory) {
        console.log(`Updating existing interest memory: ${existingMemory.content} -> ${memoryContent}`);
        
        await supabase
          .from("memories")
          .update({
            content: memoryContent,
            entity_name: trimmedInterest,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingMemory.id);

        await supabase
          .from("memory_embeddings")
          .upsert({
            memory_id: existingMemory.id,
            embedding: `[${embedding.join(",")}]`,
          }, { onConflict: 'memory_id' });

        canonicalMemoryId = existingMemory.id;
        memoriesProcessed.push(`Updated: ${trimmedInterest}`);
      } else {
        const { data: newMemory, error } = await supabase
          .from("memories")
          .insert({
            user_id,
            content: memoryContent,
            entity_type: "preference",
            entity_name: trimmedInterest,
          })
          .select()
          .single();

        if (error) {
          console.error("Error inserting interest memory:", error);
          continue;
        }

        const { error: embeddingError } = await supabase
          .from("memory_embeddings")
          .insert({
            memory_id: newMemory.id,
            embedding: `[${embedding.join(",")}]`,
          });

        if (embeddingError) {
          console.error("Error inserting embedding:", embeddingError);
        }

        canonicalMemoryId = newMemory.id;
        memoriesProcessed.push(`Added: ${trimmedInterest}`);
      }

      // STEP 3: Ensure a memory_entities entry exists for this interest
      // This makes the interest appear as a node in the Memory Graph
      try {
        const { data: existingEntity } = await supabase
          .from("memory_entities")
          .select("id, mention_count")
          .eq("user_id", user_id)
          .eq("name", trimmedInterest)
          .eq("entity_type", "Concept")
          .single();

        if (existingEntity) {
          // Update mention count
          await supabase
            .from("memory_entities")
            .update({
              mention_count: (existingEntity.mention_count || 0) + 1,
              last_mentioned_at: new Date().toISOString(),
              description: memoryContent,
            })
            .eq("id", existingEntity.id);
        } else {
          // Create new entity for this interest
          const entityEmbedding = await generateEmbedding(`Concept: ${trimmedInterest}`, ai);
          await supabase
            .from("memory_entities")
            .insert({
              user_id,
              name: trimmedInterest,
              entity_type: "Concept",
              description: memoryContent,
              embedding: entityEmbedding ? `[${entityEmbedding.join(",")}]` : null,
            });
          console.log(`Created memory_entity for interest: ${trimmedInterest}`);
        }
      } catch (entityError) {
        console.error(`Error syncing entity for interest ${trimmedInterest}:`, entityError);
      }

      // STEP 4: Deactivate any duplicate interest memories (from conversation extraction)
      const deactivated = await deactivateSimilarInterestMemories(
        supabase,
        user_id,
        trimmedInterest,
        canonicalMemoryId
      );
      duplicatesDeactivated += deactivated;
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: memoriesProcessed.length,
        duplicates_deactivated: duplicatesDeactivated,
        details: memoriesProcessed,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Sync interests error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});