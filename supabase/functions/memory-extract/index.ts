import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Types for better type safety
interface Memory {
  id: string;
  user_id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

interface ExtractedMemory {
  content: string;
  entity_type: "person" | "place" | "event" | "preference" | "fact";
  entity_name: string | null;
  action: "ADD" | "UPDATE" | "DELETE" | "NO-OP";
  related_to?: string[];
  relationship_type?: string;
}

interface ExtractionResult {
  memories: ExtractedMemory[];
  relationships: Array<{
    source: string;
    target: string;
    type: "relates_to" | "contradicts" | "supports" | "temporal_sequence" | "supersedes";
  }>;
}

const EXTRACTION_PROMPT = `你是一個記憶提取專家。分析以下對話，提取出重要的「原子事實」（Atomic Facts）。

原子事實是關於用戶的小而具體的資訊片段，例如：
- 人物關係（"我的女朋友叫小美"）
- 地點偏好（"我住在台北"）
- 興趣愛好（"我喜歡爬山"）
- 事件記錄（"我上週去了日本旅行"）
- 個人偏好（"我不喜歡吃辣"）

對於每個提取的事實，決定動作：
- ADD：新資訊，需要加入記憶
- UPDATE：更新現有資訊（如果提供了現有記憶）
- DELETE：用戶明確表示刪除某資訊
- NO-OP：無需處理

以 JSON 格式回傳：
{
  "memories": [
    {
      "content": "事實描述（使用用戶的原始語言）",
      "entity_type": "person|place|event|preference|fact",
      "entity_name": "相關實體名稱或null（使用用戶的原始語言）",
      "action": "ADD|UPDATE|DELETE|NO-OP",
      "related_to": ["相關的其他實體名稱"]
    }
  ],
  "relationships": [
    {
      "source": "實體或事實1",
      "target": "實體或事實2", 
      "type": "relates_to|contradicts|supports|temporal_sequence|supersedes"
    }
  ]
}

重要：保持用戶使用的語言，不要翻譯。如果用戶說 "I like red"，就記錄 "I like red"，不要翻譯成中文。
只提取重要且明確的事實，不要推測或編造資訊。如果對話中沒有值得記憶的內容，回傳空陣列。`;

// Generate embedding using new Gemini SDK with 768 dimensions for HNSW index compatibility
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

// Find similar memories using vector similarity - now uses separate memory_embeddings table
async function findSimilarMemories(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold = 0.85
): Promise<Array<{ id: string; content: string; similarity: number }>> {
  const embeddingStr = `[${embedding.join(",")}]`;
  
  // Use the optimized match function that joins memories with embeddings
  const { data, error } = await supabase.rpc("match_memories_optimized", {
    query_embedding: embeddingStr,
    match_threshold: threshold,
    match_count: 5,
    filter_user_id: userId,
  });

  if (error) {
    console.error("Similar memory search error:", error);
    return [];
  }

  return data || [];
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

    const { user_id, conversation_id, messages, existing_memories } = await req.json();

    if (!user_id || !messages || messages.length === 0) {
      throw new Error("user_id and messages are required");
    }

    // Format conversation for extraction
    const conversationText = messages
      .map((m: { role: string; content: string }) => 
        `${m.role === "user" ? "用戶" : "AI"}: ${m.content}`
      )
      .join("\n");

    // Include existing memories for context
    let existingContext = "";
    if (existing_memories && existing_memories.length > 0) {
      existingContext = "\n\n現有記憶（用於檢測衝突和更新）：\n" + 
        existing_memories.map((m: { content: string; entity_name: string }) => 
          `- ${m.content}${m.entity_name ? ` (${m.entity_name})` : ""}`
        ).join("\n");
    }

    // Use new Gemini SDK for extraction
    let result;
    try {
      result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: EXTRACTION_PROMPT + "\n\n對話內容：\n" + conversationText + existingContext,
        config: {
          temperature: 1,
          topP: 0.8,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Gemini API error:", errorMessage);
      
      // Return graceful response for rate limit or overload errors
      if (errorMessage.includes("429") || errorMessage.includes("503")) {
        console.log("API rate limited or overloaded, skipping memory extraction");
        return new Response(
          JSON.stringify({ 
            success: false, 
            memories_added: 0, 
            message: "API rate limited or overloaded, will retry later",
            code: "RATE_LIMITED"
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw error;
    }

    const extractedText = result.text;

    if (!extractedText) {
      return new Response(
        JSON.stringify({ success: true, memories_added: 0, message: "No content extracted" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let extraction: ExtractionResult;
    try {
      extraction = JSON.parse(extractedText);
    } catch {
      console.error("Failed to parse extraction result:", extractedText);
      return new Response(
        JSON.stringify({ success: true, memories_added: 0, message: "Invalid extraction format" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Process extracted memories
    const memoriesAdded: string[] = [];
    const memoryIdMap: Record<string, string> = {};
    const similarityLinks: Array<{ newId: string; existingId: string; similarity: number }> = [];

    for (const memory of extraction.memories || []) {
      if (memory.action === "NO-OP") continue;

      if (memory.action === "ADD") {
        // Text-based dedup check first
        const normalizedContent = memory.content.toLowerCase().trim();
        const textDuplicate = (existing_memories || []).find((m: { content: string }) => {
          const existingNormalized = m.content.toLowerCase().trim();
          return existingNormalized === normalizedContent || 
                 existingNormalized.includes(normalizedContent) ||
                 normalizedContent.includes(existingNormalized);
        });
        
        if (textDuplicate) {
          console.log(`Skipping text duplicate: "${memory.content}"`);
          continue;
        }

        // Generate embedding for the new memory
        const embedding = await generateEmbedding(memory.content, ai);
        
        // Check for semantically similar memories with higher threshold
        if (embedding) {
          const similarMemories = await findSimilarMemories(supabase, user_id, embedding, 0.78);
          
          if (similarMemories.length > 0) {
            // Found similar memory - UPDATE the existing one with new content instead of creating duplicate
            const mostSimilar = similarMemories[0];
            console.log(`Updating existing memory: "${mostSimilar.content}" -> "${memory.content}" (similarity: ${mostSimilar.similarity})`);
            
            // Update the existing memory with the new (latest) content
            await supabase
              .from("memories")
              .update({
                content: memory.content,
                entity_name: memory.entity_name || undefined,
                updated_at: new Date().toISOString(),
              })
              .eq("id", mostSimilar.id);
            
            // Update embedding in separate table
            await supabase
              .from("memory_embeddings")
              .upsert({
                memory_id: mostSimilar.id,
                embedding: `[${embedding.join(",")}]`,
              }, { onConflict: 'memory_id' });
            
            memoriesAdded.push(`Updated: ${memory.content}`);
            if (memory.entity_name) {
              memoryIdMap[memory.entity_name] = mostSimilar.id;
            }
            memoryIdMap[memory.content] = mostSimilar.id;
            continue;
          }
        }

        // No similar memory found - insert new memory without embedding (embedding goes to separate table)
        const { data: newMemory, error } = await supabase
          .from("memories")
          .insert({
            user_id,
            content: memory.content,
            entity_type: memory.entity_type,
            entity_name: memory.entity_name,
          })
          .select()
          .single();

        if (error) {
          console.error("Error inserting memory:", error);
        } else {
          // Insert embedding into separate table for efficient RAG queries
          if (embedding) {
            const { error: embeddingError } = await supabase
              .from("memory_embeddings")
              .insert({
                memory_id: newMemory.id,
                embedding: `[${embedding.join(",")}]`,
              });
            
            if (embeddingError) {
              console.error("Error inserting embedding:", embeddingError);
            }
          }
          
          memoriesAdded.push(memory.content);
          if (memory.entity_name) {
            memoryIdMap[memory.entity_name] = newMemory.id;
          }
          memoryIdMap[memory.content] = newMemory.id;
        }
      } else if (memory.action === "UPDATE" && memory.entity_name) {
        // Find and update existing memory
        const { data: existingMemory } = await supabase
          .from("memories")
          .select("id, version")
          .eq("user_id", user_id)
          .eq("entity_name", memory.entity_name)
          .eq("is_active", true)
          .single();

        if (existingMemory) {
          // Generate embedding for updated memory
          const embedding = await generateEmbedding(memory.content, ai);
          
          // Create new version and mark old as superseded
          const { data: newMemory } = await supabase
            .from("memories")
            .insert({
              user_id,
              content: memory.content,
              entity_type: memory.entity_type,
              entity_name: memory.entity_name,
              version: existingMemory.version + 1,
            })
            .select()
            .single();

          if (newMemory) {
            // Insert embedding into separate table
            if (embedding) {
              await supabase
                .from("memory_embeddings")
                .insert({
                  memory_id: newMemory.id,
                  embedding: `[${embedding.join(",")}]`,
                });
            }
            
            // Mark old memory as superseded
            await supabase
              .from("memories")
              .update({ is_active: false, superseded_by: newMemory.id })
              .eq("id", existingMemory.id);

            // Create supersedes relationship
            await supabase.from("memory_relationships").insert({
              source_memory_id: newMemory.id,
              target_memory_id: existingMemory.id,
              relationship_type: "supersedes",
            });

            memoriesAdded.push(`Updated: ${memory.content}`);
            memoryIdMap[memory.content] = newMemory.id;
            if (memory.entity_name) {
              memoryIdMap[memory.entity_name] = newMemory.id;
            }
          }
        }
      } else if (memory.action === "DELETE" && memory.entity_name) {
        // Mark memory as inactive
        await supabase
          .from("memories")
          .update({ is_active: false })
          .eq("user_id", user_id)
          .eq("entity_name", memory.entity_name)
          .eq("is_active", true);

        memoriesAdded.push(`Deleted: ${memory.entity_name}`);
      }
    }

    // Process relationships
    for (const rel of extraction.relationships || []) {
      const sourceId = memoryIdMap[rel.source];
      const targetId = memoryIdMap[rel.target];

      if (sourceId && targetId && sourceId !== targetId) {
        try {
          await supabase.from("memory_relationships").insert({
            source_memory_id: sourceId,
            target_memory_id: targetId,
            relationship_type: rel.type,
          });
        } catch {
          // Ignore duplicate relationships
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        memories_added: memoriesAdded.length,
        memories: memoriesAdded,
        similarity_links: similarityLinks,
        extraction: extraction,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Memory extraction error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
