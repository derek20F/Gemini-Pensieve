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

interface Memory {
  id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  similarity: number;
  retrieval_method?: string;
  created_at?: string;
  updated_at?: string;
  memory_timestamp?: string;
  is_time_related?: boolean;
  state?: "active" | "paused" | "archived" | "deleted";
}

interface EntityRelationship {
  source_entity: string;
  relationship_type: string;
  target_entity: string;
  relationship_text: string;
  similarity: number;
}

interface QueryRequest {
  query: string;
  user_id: string;
  conversation_id?: string;
  match_threshold?: number;
  match_count?: number;
  retrieval_method?: "vector" | "entity" | "triplet" | "dual" | "all";
  include_session_memories?: boolean;
  include_graph?: boolean;
}

interface QueryResult {
  memories: Memory[];
  session_memories?: Memory[];
  entity_relationships?: EntityRelationship[];
  retrieval_stats: {
    vector_count: number;
    entity_count: number;
    triplet_count: number;
    session_count: number;
  };
  temporal_hint?: string;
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

// Vector similarity search (standard RAG)
async function vectorSearch(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold: number,
  count: number
): Promise<Memory[]> {
  const embeddingStr = `[${embedding.join(",")}]`;

  const { data, error } = await supabase.rpc("match_memories_optimized", {
    query_embedding: embeddingStr,
    match_threshold: threshold,
    match_count: count,
    filter_user_id: userId,
  });

  if (error) {
    console.error("Vector search error:", error);
    return [];
  }

  return (data || []).map((m: any) => ({
    ...m,
    retrieval_method: "vector",
  }));
}

// Entity-centric search (Mem0g style)
async function entityCentricSearch(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold: number,
  count: number
): Promise<Memory[]> {
  const embeddingStr = `[${embedding.join(",")}]`;

  const { data, error } = await supabase.rpc("get_entity_centric_memories", {
    query_embedding: embeddingStr,
    filter_user_id: userId,
    match_threshold: threshold,
    match_count: count,
  });

  if (error) {
    console.error("Entity-centric search error:", error);
    return [];
  }

  return (data || []).map((m: any) => ({
    id: m.memory_id,
    content: m.content,
    entity_type: m.entity_type,
    entity_name: m.entity_name,
    similarity: m.similarity,
    retrieval_method: "entity",
    relationship_type: m.relationship_type,
    related_entity_name: m.related_entity_name,
  }));
}

// Semantic triplet search (Mem0g style) - returns empty if function doesn't exist
async function tripletSearch(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold: number,
  count: number
): Promise<EntityRelationship[]> {
  const embeddingStr = `[${embedding.join(",")}]`;

  const { data, error } = await supabase.rpc("match_semantic_triplets", {
    query_embedding: embeddingStr,
    filter_user_id: userId,
    match_threshold: threshold,
    match_count: count,
  });

  if (error) {
    // Function doesn't exist - this is expected if graph memory isn't set up
    console.log("Triplet search not available (function may not exist)");
    return [];
  }

  return (data || []).map((t: any) => ({
    source_entity: t.source_entity,
    relationship_type: t.relationship_type,
    target_entity: t.target_entity,
    relationship_text: t.relationship_text,
    similarity: t.similarity,
    source_memory_id: t.source_memory_id,
  }));
}

// Dual retrieval (Mem0g style - combines vector + entity)
// Falls back to vector search if advanced functions don't exist
async function dualRetrieval(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold: number,
  count: number
): Promise<Memory[]> {
  const embeddingStr = `[${embedding.join(",")}]`;

  // Try dual_retrieval_memories first
  const { data, error } = await supabase.rpc("dual_retrieval_memories", {
    query_embedding: embeddingStr,
    filter_user_id: userId,
    match_threshold: threshold,
    match_count: count,
  });

  if (error) {
    // Fallback to standard vector search if dual retrieval function doesn't exist
    console.log("Dual retrieval not available, falling back to vector search");
    return vectorSearch(supabase, userId, embedding, threshold, count);
  }

  return data || [];
}

// Session memory search - returns empty if table doesn't exist
async function sessionMemorySearch(
  supabase: any,
  userId: string,
  conversationId: string | undefined,
  embedding: number[],
  count: number
): Promise<Memory[]> {
  try {
    // For session memories, we do a simple query since they don't have separate embeddings
    let query = supabase
      .from("session_memories")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("importance_score", { ascending: false })
      .limit(count);

    if (conversationId) {
      query = query.eq("conversation_id", conversationId);
    }

    const { data, error } = await query;

    if (error) {
      // Table doesn't exist - this is expected if Mem0 tables aren't set up
      console.log("Session memories not available (table may not exist)");
      return [];
    }

    return (data || []).map((m: any) => ({
      id: m.id,
      content: m.content,
      entity_type: m.entity_type,
      entity_name: m.entity_name,
      similarity: m.importance_score,
      retrieval_method: "session",
      created_at: m.created_at,
    }));
  } catch {
    return [];
  }
}

// Get memories from triplet relationships
async function getMemoriesFromTriplets(
  supabase: any,
  triplets: EntityRelationship[]
): Promise<Memory[]> {
  const memoryIds = triplets
    .map((t: any) => t.source_memory_id)
    .filter(Boolean);

  if (memoryIds.length === 0) {
    return [];
  }

  // Use state='active' instead of is_active for Mem0-style memory states
  const { data, error } = await supabase
    .from("memories")
    .select("*")
    .in("id", memoryIds)
    .or("state.eq.active,and(state.is.null,is_active.eq.true)"); // Support both old and new schema

  if (error) {
    console.error("Error fetching triplet memories:", error);
    return [];
  }

  return (data || []).map((m: any) => ({
    ...m,
    retrieval_method: "triplet",
    similarity: 1.0, // These are explicitly linked
  }));
}

// Deduplicate memories by ID
function deduplicateMemories(memories: Memory[]): Memory[] {
  const seen = new Map<string, Memory>();

  for (const mem of memories) {
    const existing = seen.get(mem.id);
    if (!existing || (existing.similarity || 0) < (mem.similarity || 0)) {
      seen.set(mem.id, mem);
    }
  }

  return Array.from(seen.values());
}

// Sort memories with temporal prioritization (Mem0-style)
// More recent memories are prioritized for similar content
function sortMemoriesWithTemporalPriority(memories: Memory[]): Memory[] {
  return memories.sort((a, b) => {
    // Primary: similarity score
    const simDiff = (b.similarity || 0) - (a.similarity || 0);
    
    // If similarity is very close (within 0.05), prioritize by recency
    if (Math.abs(simDiff) < 0.05) {
      const aTime = a.updated_at || a.created_at || "";
      const bTime = b.updated_at || b.created_at || "";
      // More recent first
      return bTime.localeCompare(aTime);
    }
    
    return simDiff;
  });
}

// Generate temporal hint for prompts (Mem0-style guidance)
function generateTemporalHint(memories: Memory[]): string {
  const hasTimeRelated = memories.some((m) => m.is_time_related || m.memory_timestamp);
  const hasMultiple = memories.length > 1;
  
  if (!hasMultiple) {
    return "";
  }
  
  let hint = "TEMPORAL PRIORITY: ";
  
  if (hasTimeRelated) {
    hint += "Some memories have timestamps. If memories contain contradictory information, prioritize the most recent memory based on timestamps or updated_at dates. ";
  } else {
    hint += "If memories contain contradictory information, prioritize the most recently updated memory. ";
  }
  
  hint += "When the user asks about current preferences or facts, prefer newer memories over older ones.";
  
  return hint;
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

    if (!GOOGLE_API_KEY) throw new Error("GOOGLE_API_KEY is not configured");
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase configuration missing");
    }

    const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const {
      query,
      user_id,
      conversation_id,
      match_threshold = 0.5,
      match_count = 10,
      retrieval_method = "dual", // Default to dual retrieval like Mem0g
      include_session_memories = true,
      include_graph = true,
    }: QueryRequest = await req.json();

    if (!query || !user_id) {
      throw new Error("query and user_id are required");
    }

    console.log(
      `Querying memories for user: ${user_id}, method: ${retrieval_method}, query: "${query.substring(0, 50)}..."`
    );

    // Generate embedding for the query
    const queryEmbedding = await generateEmbedding(query, ai);

    if (!queryEmbedding) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Failed to generate query embedding",
          memories: [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result: QueryResult = {
      memories: [],
      session_memories: [],
      entity_relationships: [],
      retrieval_stats: {
        vector_count: 0,
        entity_count: 0,
        triplet_count: 0,
        session_count: 0,
      },
    };

    // Execute retrieval based on method
    const retrievalPromises: Promise<any>[] = [];

    if (retrieval_method === "vector" || retrieval_method === "all") {
      retrievalPromises.push(
        vectorSearch(supabase, user_id, queryEmbedding, match_threshold, match_count).then(
          (memories) => {
            result.memories.push(...memories);
            result.retrieval_stats.vector_count = memories.length;
          }
        )
      );
    }

    if (retrieval_method === "entity" || retrieval_method === "all") {
      retrievalPromises.push(
        entityCentricSearch(supabase, user_id, queryEmbedding, match_threshold, match_count).then(
          (memories) => {
            result.memories.push(...memories);
            result.retrieval_stats.entity_count = memories.length;
          }
        )
      );
    }

    if (retrieval_method === "dual") {
      retrievalPromises.push(
        dualRetrieval(supabase, user_id, queryEmbedding, match_threshold, match_count).then(
          (memories) => {
            result.memories.push(...memories);
            // Count by retrieval method
            result.retrieval_stats.vector_count = memories.filter(
              (m) => m.retrieval_method === "vector"
            ).length;
            result.retrieval_stats.entity_count = memories.filter(
              (m) => m.retrieval_method === "entity"
            ).length;
          }
        )
      );
    }

    if ((retrieval_method === "triplet" || retrieval_method === "all" || include_graph) && include_graph) {
      retrievalPromises.push(
        tripletSearch(supabase, user_id, queryEmbedding, match_threshold, match_count).then(
          async (triplets) => {
            result.entity_relationships = triplets;
            result.retrieval_stats.triplet_count = triplets.length;

            // Also get the memories linked to these triplets
            if (triplets.length > 0) {
              const tripletMemories = await getMemoriesFromTriplets(supabase, triplets);
              result.memories.push(...tripletMemories);
            }
          }
        )
      );
    }

    if (include_session_memories) {
      retrievalPromises.push(
        sessionMemorySearch(supabase, user_id, conversation_id, queryEmbedding, match_count / 2).then(
          (memories) => {
            result.session_memories = memories;
            result.retrieval_stats.session_count = memories.length;
          }
        )
      );
    }

    // Wait for all retrieval methods
    await Promise.all(retrievalPromises);

    // Deduplicate memories
    result.memories = deduplicateMemories(result.memories);

    // Sort with temporal prioritization (Mem0-style: recent memories prioritized for similar content)
    result.memories = sortMemoriesWithTemporalPriority(result.memories);

    // Limit to match_count
    result.memories = result.memories.slice(0, match_count);

    // Generate temporal hint for prompts
    result.temporal_hint = generateTemporalHint(result.memories);

    console.log(
      `Found ${result.memories.length} memories, ${result.session_memories?.length || 0} session memories, ${result.entity_relationships?.length || 0} relationships`
    );

    return new Response(
      JSON.stringify({
        success: true,
        memories: result.memories,
        session_memories: result.session_memories,
        entity_relationships: result.entity_relationships,
        retrieval_stats: result.retrieval_stats,
        temporal_hint: result.temporal_hint,
        query_embedding_generated: true,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Query memories error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        memories: [],
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
