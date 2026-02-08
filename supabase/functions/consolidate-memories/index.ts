import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface Memory {
  id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  created_at: string;
}

interface ConsolidationResult {
  consolidated_content: string;
  consolidation_type: "merge" | "summarize" | "dedupe";
  source_ids: string[];
  reasoning: string;
}

const CONSOLIDATION_PROMPT = `You are a memory consolidation expert. Analyze the following related memories and determine how to consolidate them.

For each group of similar memories, decide:
1. **merge**: Combine complementary information into a single comprehensive memory
2. **summarize**: Create a higher-level summary when details are redundant
3. **dedupe**: Keep the most recent/accurate when memories are near-duplicates

Return a JSON response:
{
  "consolidations": [
    {
      "consolidated_content": "The merged/summarized memory content",
      "consolidation_type": "merge|summarize|dedupe",
      "source_ids": ["id1", "id2"],
      "reasoning": "Brief explanation of why this consolidation was chosen"
    }
  ],
  "skip_ids": ["ids to skip because they don't need consolidation"]
}

Guidelines:
- Preserve all unique information during merge
- Keep temporal information and dates
- Use the same language as the original memories
- Ensure consolidated memory is still an atomic fact
- Don't over-consolidate - keep distinct facts separate`;

// Generate embedding using new Gemini SDK with 768 dimensions for HNSW index compatibility
async function generateEmbedding(
  text: string,
  ai: GoogleGenAI
): Promise<number[] | null> {
  try {
    const result = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: text,
      config: {
        outputDimensionality: 768, // Set to 768 for HNSW index compatibility
      },
    });
    return result.embeddings?.[0]?.values || null;
  } catch (error) {
    console.error("Embedding generation error:", error);
    return null;
  }
}

// Find clusters of similar memories
async function findMemoryClusters(
  supabase: any,
  userId: string,
  similarityThreshold = 0.8
): Promise<Map<string, Memory[]>> {
  const { data: memories, error } = await supabase
    .from("memories")
    .select(`
      id,
      content,
      entity_type,
      entity_name,
      created_at,
      memory_embeddings!inner(embedding)
    `)
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error || !memories || memories.length < 2) {
    return new Map();
  }

  // Find similar pairs using the database function
  const { data: pairs } = await supabase.rpc("get_memories_for_consolidation", {
    filter_user_id: userId,
    similarity_threshold: similarityThreshold,
    min_cluster_size: 2,
  });

  // Group into clusters
  const clusters = new Map<string, Memory[]>();
  const processed = new Set<string>();

  for (const pair of pairs || []) {
    if (processed.has(pair.memory_id)) continue;

    // Find the memory object
    const memory = memories.find((m: Memory) => m.id === pair.memory_id);
    if (!memory) continue;

    const clusterId = pair.cluster_id.toString();
    if (!clusters.has(clusterId)) {
      clusters.set(clusterId, []);
    }
    clusters.get(clusterId)!.push(memory);
    processed.add(pair.memory_id);
  }

  return clusters;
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
      similarity_threshold = 0.8,
      max_consolidations = 10,
      dry_run = false 
    } = await req.json();

    if (!user_id) {
      throw new Error("user_id is required");
    }

    console.log(`Starting memory consolidation for user: ${user_id}`);

    // Find memory clusters
    const clusters = await findMemoryClusters(supabase, user_id, similarity_threshold);

    if (clusters.size === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          consolidated: 0,
          message: "No memories to consolidate",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${clusters.size} memory clusters for consolidation`);

    // Prepare memories for LLM analysis
    const memoriesForAnalysis: { id: string; content: string; created_at: string }[] = [];
    for (const [, clusterMemories] of clusters) {
      for (const mem of clusterMemories) {
        memoriesForAnalysis.push({
          id: mem.id,
          content: mem.content,
          created_at: mem.created_at,
        });
      }
    }

    // Use LLM to determine consolidation strategy
    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: CONSOLIDATION_PROMPT +
        "\n\nMemories to analyze:\n" +
        JSON.stringify(memoriesForAnalysis, null, 2),
      config: {
        temperature: 1,
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
      },
    });

    const responseText = result.text;
    if (!responseText) {
      throw new Error("Failed to get consolidation recommendations");
    }

    let consolidationPlan: {
      consolidations: ConsolidationResult[];
      skip_ids: string[];
    };

    try {
      consolidationPlan = JSON.parse(responseText);
    } catch {
      console.error("Failed to parse consolidation plan:", responseText);
      throw new Error("Invalid consolidation plan format");
    }

    if (dry_run) {
      return new Response(
        JSON.stringify({
          success: true,
          dry_run: true,
          plan: consolidationPlan,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Execute consolidations
    const results: Array<{
      consolidated_id: string;
      source_ids: string[];
      type: string;
    }> = [];

    for (const consolidation of consolidationPlan.consolidations.slice(
      0,
      max_consolidations
    )) {
      try {
        // Generate embedding for consolidated memory
        const embedding = await generateEmbedding(
          consolidation.consolidated_content,
          ai
        );

        // Get original memory details for entity info
        const sourceMemory = memoriesForAnalysis.find(
          (m) => m.id === consolidation.source_ids[0]
        );
        const originalMemory = await supabase
          .from("memories")
          .select("entity_type, entity_name")
          .eq("id", consolidation.source_ids[0])
          .single();

        // Create consolidated memory
        const { data: newMemory, error: insertError } = await supabase
          .from("memories")
          .insert({
            user_id,
            content: consolidation.consolidated_content,
            entity_type: originalMemory.data?.entity_type || "fact",
            entity_name: originalMemory.data?.entity_name,
          })
          .select()
          .single();

        if (insertError) {
          console.error("Failed to create consolidated memory:", insertError);
          continue;
        }

        // Add embedding
        if (embedding) {
          await supabase.from("memory_embeddings").insert({
            memory_id: newMemory.id,
            embedding: `[${embedding.join(",")}]`,
          });
        }

        // Mark source memories as inactive
        await supabase
          .from("memories")
          .update({ is_active: false, superseded_by: newMemory.id })
          .in("id", consolidation.source_ids);

        // Create consolidation record
        await supabase.from("memory_consolidations").insert({
          user_id,
          consolidated_memory_id: newMemory.id,
          source_memory_ids: consolidation.source_ids,
          consolidation_type: consolidation.consolidation_type,
        });

        // Create supersedes relationships
        for (const sourceId of consolidation.source_ids) {
          await supabase.from("memory_relationships").insert({
            source_memory_id: newMemory.id,
            target_memory_id: sourceId,
            relationship_type: "supersedes",
            metadata: { consolidation_type: consolidation.consolidation_type },
          });
        }

        results.push({
          consolidated_id: newMemory.id,
          source_ids: consolidation.source_ids,
          type: consolidation.consolidation_type,
        });

        console.log(
          `Consolidated ${consolidation.source_ids.length} memories into ${newMemory.id}`
        );
      } catch (err) {
        console.error("Consolidation error:", err);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        consolidated: results.length,
        results,
        clusters_found: clusters.size,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Memory consolidation error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
