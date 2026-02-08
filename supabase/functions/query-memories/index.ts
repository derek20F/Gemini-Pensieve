import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Generate embedding using the new Gemini SDK
async function generateEmbedding(text: string, ai: GoogleGenAI): Promise<number[] | null> {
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

interface QueryRequest {
  query: string;
  user_id: string;
  match_threshold?: number;
  match_count?: number;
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

    // Initialize the new Gemini SDK
    const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { 
      query, 
      user_id, 
      match_threshold = 0.5, 
      match_count = 10 
    }: QueryRequest = await req.json();

    if (!query || !user_id) {
      throw new Error("query and user_id are required");
    }

    console.log(`Querying memories for user: ${user_id}, query: "${query}"`);

    // Generate embedding for the query
    const queryEmbedding = await generateEmbedding(query, ai);
    
    if (!queryEmbedding) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Failed to generate query embedding",
          memories: [] 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use the optimized match function that joins with memory_embeddings table
    const embeddingStr = `[${queryEmbedding.join(",")}]`;
    const { data: memories, error } = await supabase.rpc("match_memories_optimized", {
      query_embedding: embeddingStr,
      match_threshold: match_threshold,
      match_count: match_count,
      filter_user_id: user_id,
    });

    if (error) {
      console.error("Memory query error:", error);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: error.message,
          memories: [] 
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${memories?.length || 0} relevant memories`);

    return new Response(
      JSON.stringify({
        success: true,
        memories: memories || [],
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
        memories: [] 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
