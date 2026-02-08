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
  user_id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  similarity?: number;
}

interface ExtractedMemory {
  content: string;
  entity_type: "person" | "place" | "event" | "preference" | "fact" | "temporal";
  entity_name: string | null;
  importance: number; // 0-1 score for session->long-term promotion
  is_temporal: boolean;
  timestamp_reference?: string;
  related_entities?: string[];
}

interface EntityTriplet {
  source_entity: string;
  source_type: string;
  relationship: string;
  target_entity: string;
  target_type: string;
}

interface ExtractionResult {
  memories: ExtractedMemory[];
  entities: EntityTriplet[];
}

interface MemoryOperation {
  operation: "ADD" | "UPDATE" | "DELETE" | "NOOP";
  memory_content: string;
  existing_memory_id?: string;
  merged_content?: string;
  reasoning: string;
}

interface ExtractionRequest {
  user_id: string;
  conversation_id?: string;
  messages: Message[];
  memory_level?: "session" | "user";
  recency_window?: number;
  async_mode?: boolean; // If true, return immediately and process in background
}

// ============================================
// Content Chunking Utilities
// ============================================

interface ContentChunk {
  content: string;
  dateContext?: string; // If diary entry, the date header
  chunkIndex: number;
  totalChunks: number;
}

// Common date patterns (supports multiple formats)
const DATE_PATTERNS = [
  // 2023/Jan/21, 2023/January/21
  /^\d{4}\/[A-Za-z]+\/\d{1,2}/m,
  // 2023-01-21, 2023/01/21
  /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/m,
  // January 21, 2023 or Jan 21, 2023
  /^[A-Za-z]+\s+\d{1,2},?\s+\d{4}/m,
  // 21 January 2023 or 21 Jan 2023
  /^\d{1,2}\s+[A-Za-z]+\s+\d{4}/m,
  // 2023年1月21日 (Chinese/Japanese)
  /^\d{4}年\d{1,2}月\d{1,2}日/m,
];

// Regex to split by date headers
const DATE_SPLIT_REGEX = /(?=^\d{4}[-/][A-Za-z0-9]+[-/]\d{1,2}|^\d{4}年\d{1,2}月\d{1,2}日|^[A-Za-z]+\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/gm;

/**
 * Estimate token count (rough: ~4 chars per token for mixed content)
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Detect if text looks like a diary with date headers
 */
function isDiaryFormat(text: string): boolean {
  let matchCount = 0;
  for (const pattern of DATE_PATTERNS) {
    const matches = text.match(new RegExp(pattern.source, 'gm'));
    if (matches) matchCount += matches.length;
  }
  // Consider diary if at least 2 date headers found
  return matchCount >= 2;
}

/**
 * Extract date from the beginning of a text chunk
 */
function extractDateHeader(text: string): string | undefined {
  for (const pattern of DATE_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return undefined;
}

/**
 * Chunk diary-format text by date entries
 */
function chunkByDates(text: string, maxTokensPerChunk: number = 1500): ContentChunk[] {
  // Split by date headers while keeping the delimiters
  const entries = text.split(DATE_SPLIT_REGEX).filter(e => e.trim());
  
  const chunks: ContentChunk[] = [];
  let currentChunk = "";
  let currentDate: string | undefined;
  
  for (const entry of entries) {
    const entryDate = extractDateHeader(entry);
    const entryTokens = estimateTokens(entry);
    
    // If single entry exceeds max, it becomes its own chunk
    if (entryTokens > maxTokensPerChunk) {
      // Flush current chunk first
      if (currentChunk.trim()) {
        chunks.push({
          content: currentChunk.trim(),
          dateContext: currentDate,
          chunkIndex: chunks.length,
          totalChunks: 0, // Will be updated later
        });
        currentChunk = "";
      }
      // Add large entry as its own chunk
      chunks.push({
        content: entry.trim(),
        dateContext: entryDate,
        chunkIndex: chunks.length,
        totalChunks: 0,
      });
      currentDate = undefined;
    }
    // If adding this entry would exceed limit, flush and start new chunk
    else if (estimateTokens(currentChunk + entry) > maxTokensPerChunk && currentChunk.trim()) {
      chunks.push({
        content: currentChunk.trim(),
        dateContext: currentDate,
        chunkIndex: chunks.length,
        totalChunks: 0,
      });
      currentChunk = entry;
      currentDate = entryDate;
    }
    // Otherwise, accumulate
    else {
      currentChunk += (currentChunk ? "\n\n" : "") + entry;
      if (entryDate) currentDate = entryDate; // Use first date in chunk
    }
  }
  
  // Don't forget the last chunk
  if (currentChunk.trim()) {
    chunks.push({
      content: currentChunk.trim(),
      dateContext: currentDate,
      chunkIndex: chunks.length,
      totalChunks: 0,
    });
  }
  
  // Update total chunks count
  chunks.forEach(c => c.totalChunks = chunks.length);
  
  return chunks;
}

/**
 * Chunk general text by paragraphs with smart merging
 */
function chunkByParagraphs(text: string, maxTokensPerChunk: number = 1500): ContentChunk[] {
  // Split by double newlines (paragraphs)
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim());
  
  const chunks: ContentChunk[] = [];
  let currentChunk = "";
  
  for (const paragraph of paragraphs) {
    const paragraphTokens = estimateTokens(paragraph);
    
    // If single paragraph exceeds max, split by sentences
    if (paragraphTokens > maxTokensPerChunk) {
      // Flush current chunk first
      if (currentChunk.trim()) {
        chunks.push({
          content: currentChunk.trim(),
          chunkIndex: chunks.length,
          totalChunks: 0,
        });
        currentChunk = "";
      }
      
      // Split large paragraph by sentences
      const sentences = paragraph.match(/[^.!?。！？]+[.!?。！？]+/g) || [paragraph];
      let sentenceChunk = "";
      
      for (const sentence of sentences) {
        if (estimateTokens(sentenceChunk + sentence) > maxTokensPerChunk && sentenceChunk.trim()) {
          chunks.push({
            content: sentenceChunk.trim(),
            chunkIndex: chunks.length,
            totalChunks: 0,
          });
          sentenceChunk = sentence;
        } else {
          sentenceChunk += sentence;
        }
      }
      
      if (sentenceChunk.trim()) {
        chunks.push({
          content: sentenceChunk.trim(),
          chunkIndex: chunks.length,
          totalChunks: 0,
        });
      }
    }
    // If adding this paragraph would exceed limit, flush and start new chunk
    else if (estimateTokens(currentChunk + "\n\n" + paragraph) > maxTokensPerChunk && currentChunk.trim()) {
      chunks.push({
        content: currentChunk.trim(),
        chunkIndex: chunks.length,
        totalChunks: 0,
      });
      currentChunk = paragraph;
    }
    // Otherwise, accumulate
    else {
      currentChunk += (currentChunk ? "\n\n" : "") + paragraph;
    }
  }
  
  // Don't forget the last chunk
  if (currentChunk.trim()) {
    chunks.push({
      content: currentChunk.trim(),
      chunkIndex: chunks.length,
      totalChunks: 0,
    });
  }
  
  // Update total chunks count
  chunks.forEach(c => c.totalChunks = chunks.length);
  
  return chunks;
}

/**
 * Main chunking function - auto-detects format and applies appropriate strategy
 */
function chunkContent(text: string, maxTokensPerChunk: number = 1500): ContentChunk[] {
  const totalTokens = estimateTokens(text);
  
  // If text is small enough, return as single chunk
  if (totalTokens <= maxTokensPerChunk) {
    return [{
      content: text,
      dateContext: extractDateHeader(text),
      chunkIndex: 0,
      totalChunks: 1,
    }];
  }
  
  // Detect format and chunk accordingly
  if (isDiaryFormat(text)) {
    console.log(`Detected diary format, chunking by dates...`);
    return chunkByDates(text, maxTokensPerChunk);
  } else {
    console.log(`Using paragraph-based chunking...`);
    return chunkByParagraphs(text, maxTokensPerChunk);
  }
}

// ============================================
// Robust JSON Parsing
// ============================================

function safeParseJson(raw: string): ExtractionResult {
  // Step 1: Strip markdown code block wrappers
  let cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  // Step 2: Find JSON boundaries
  const jsonStart = cleaned.indexOf("{");
  const jsonEnd = cleaned.lastIndexOf("}");

  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error("No JSON object found in LLM response");
  }

  cleaned = cleaned.substring(jsonStart, jsonEnd + 1);

  // Step 3: Try direct parse first
  try {
    return JSON.parse(cleaned);
  } catch (_firstError) {
    // Step 4: Attempt repair for common LLM issues
    console.warn("Direct JSON.parse failed, attempting repair...");
    console.log("Raw JSON (first 1000 chars):", cleaned.substring(0, 1000));
    console.log("Raw JSON (last 500 chars):", cleaned.substring(cleaned.length - 500));

    // Remove incomplete last object in arrays (common truncation issue)
    // Find the last complete object in "memories" array
    const memoriesMatch = cleaned.match(/"memories"\s*:\s*\[/);
    if (memoriesMatch) {
      const memoriesStart = cleaned.indexOf(memoriesMatch[0]) + memoriesMatch[0].length;
      let depth = 1; // We're inside the memories array
      let lastCompleteObjectEnd = memoriesStart;
      let inString = false;
      let prevChar = '';
      
      for (let i = memoriesStart; i < cleaned.length; i++) {
        const char = cleaned[i];
        
        // Track string state
        if (char === '"' && prevChar !== '\\') {
          inString = !inString;
        }
        
        if (!inString) {
          if (char === '{') depth++;
          else if (char === '}') {
            depth--;
            if (depth === 1) {
              // Found a complete object in the array
              lastCompleteObjectEnd = i + 1;
            }
          }
          else if (char === '[') depth++;
          else if (char === ']') {
            depth--;
            if (depth === 0) {
              // Found the end of memories array
              break;
            }
          }
        }
        prevChar = char;
      }
      
      // Reconstruct JSON with only complete objects
      const beforeMemories = cleaned.substring(0, memoriesStart);
      const completeMemories = cleaned.substring(memoriesStart, lastCompleteObjectEnd);
      
      // Check if there's an entities array after memories
      const afterMemoriesText = cleaned.substring(lastCompleteObjectEnd);
      const entitiesMatch = afterMemoriesText.match(/]\s*,?\s*"entities"\s*:\s*\[/);
      
      let reconstructed;
      if (entitiesMatch) {
        // Has entities array - try to salvage it too
        const entitiesStartInAfter = afterMemoriesText.indexOf(entitiesMatch[0]);
        reconstructed = beforeMemories + completeMemories + '], "entities": []}';
      } else {
        reconstructed = beforeMemories + completeMemories + '], "entities": []}';
      }
      
      try {
        const result = JSON.parse(reconstructed);
        console.log(`Repaired JSON: extracted ${result.memories?.length || 0} memories`);
        return result;
      } catch (repairError) {
        console.warn("First repair attempt failed, trying fallback...");
      }
    }

    // Fallback: Original repair logic
    cleaned = cleaned
      .replace(/,\s*}/g, "}")       // trailing commas before }
      .replace(/,\s*]/g, "]")       // trailing commas before ]
      .replace(/[\x00-\x1F\x7F]/g, (ch) => {
        // Keep \n \r \t but remove other control chars
        if (ch === "\n" || ch === "\r" || ch === "\t") return ch;
        return "";
      });

    // Fix unbalanced braces/brackets (truncated output)
    let braces = 0, brackets = 0;
    let inString = false;
    let prevChar = "";
    for (const char of cleaned) {
      if (char === '"' && prevChar !== "\\") inString = !inString;
      if (!inString) {
        if (char === "{") braces++;
        if (char === "}") braces--;
        if (char === "[") brackets++;
        if (char === "]") brackets--;
      }
      prevChar = char;
    }

    // If we're inside an unterminated string, close it
    if (inString) {
      cleaned += '"';
    }
    while (brackets > 0) { cleaned += "]"; brackets--; }
    while (braces > 0) { cleaned += "}"; braces--; }

    // Remove any trailing commas we may have introduced
    cleaned = cleaned
      .replace(/,\s*}/g, "}")
      .replace(/,\s*]/g, "]");

    return JSON.parse(cleaned);
  }
}

// ============================================
// Prompts (Mem0-style)
// ============================================

// Phase 1: Extraction prompt (like Mem0's extraction phase)
const EXTRACTION_PROMPT = `You are a memory extraction expert. Analyze the conversation and extract "Atomic Facts" - small, specific pieces of information about the user.

## What to Extract:
- **Person relationships**: "My girlfriend is named Mei", "I work with John"
- **Location preferences**: "I live in Taipei", "My favorite café is Blue Bottle"
- **Interests & hobbies**: "I love hiking", "I'm learning piano"
- **Events & experiences**: "I went to Japan last week", "I graduated in 2020"
- **Preferences**: "I don't eat spicy food", "I prefer morning meetings"
- **Temporal facts**: Facts with time references that should be remembered

## Entity Relationships (Graph Memory):
Also extract entity relationships as triplets:
- (Alice, is_girlfriend_of, User)
- (User, lives_in, Taipei)
- (User, works_at, Google)

## Output Format (JSON):
{
  "memories": [
    {
      "content": "Fact description (preserve original language)",
      "entity_type": "person|place|event|preference|fact|temporal",
      "entity_name": "Entity name or null",
      "importance": 0.0-1.0,
      "is_temporal": true/false,
      "timestamp_reference": "2024-01-15 or relative like 'last week'",
      "related_entities": ["entity1", "entity2"]
    }
  ],
  "entities": [
    {
      "source_entity": "Entity name",
      "source_type": "Person|Location|Organization|Concept|Event",
      "relationship": "relationship_type",
      "target_entity": "Target entity",
      "target_type": "Person|Location|Organization|Concept|Event"
    }
  ]
}

## Guidelines:
- Preserve the user's original language (don't translate)
- Only extract explicit facts, don't infer or guess
- Importance score: 0.3 for trivial, 0.5 for normal, 0.8+ for core identity facts
- If no memorable content, return empty arrays`;

// Phase 2: Update prompt (like Mem0's tool calling for ADD/UPDATE/DELETE/NOOP)
const UPDATE_PROMPT = `You are a memory manager. For each extracted memory, decide what operation to perform based on similar existing memories.

## Operations:
1. **ADD**: New information, no similar memory exists
2. **UPDATE**: Similar memory exists, merge new info with existing (provide merged_content)
3. **DELETE**: User explicitly stated to forget/remove something
4. **NOOP**: Information already exists exactly, no action needed

## Decision Criteria:
- If existing memory says the same thing differently → NOOP
- If new info contradicts existing → UPDATE with latest info
- If new info adds detail to existing → UPDATE with merged content
- If completely new fact → ADD
- If user says "forget X" or "I no longer..." → DELETE

## Input Format:
{
  "extracted": { memory object },
  "similar_memories": [ { id, content, similarity } ]
}

## Output Format (JSON):
{
  "operation": "ADD|UPDATE|DELETE|NOOP",
  "memory_content": "The memory content to store",
  "existing_memory_id": "ID if updating/deleting",
  "merged_content": "Merged content if UPDATE",
  "reasoning": "Brief explanation"
}`;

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

// Safe date parsing - returns null for invalid/relative dates
function safeParseDate(dateStr: string | undefined | null): string | null {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    // Check if the date is valid (not NaN)
    if (isNaN(d.getTime())) {
      console.log(`Invalid date string, skipping: "${dateStr}"`);
      return null;
    }
    return d.toISOString();
  } catch {
    console.log(`Date parsing error, skipping: "${dateStr}"`);
    return null;
  }
}

async function findSimilarMemories(
  supabase: any,
  userId: string,
  embedding: number[],
  threshold = 0.75
): Promise<Array<{ id: string; content: string; similarity: number }>> {
  const embeddingStr = `[${embedding.join(",")}]`;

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

  return (data || []).map((d: any) => ({
    id: d.id,
    content: d.content,
    similarity: d.similarity,
  }));
}

async function getConversationSummary(
  supabase: any,
  conversationId: string
): Promise<string | null> {
  const { data } = await supabase
    .from("conversation_summaries")
    .select("summary")
    .eq("conversation_id", conversationId)
    .single();

  return data?.summary || null;
}

async function getOrCreateEntity(
  supabase: any,
  userId: string,
  name: string,
  entityType: string,
  ai: GoogleGenAI
): Promise<string> {
  // Check if entity exists
  const { data: existing } = await supabase
    .from("memory_entities")
    .select("id")
    .eq("user_id", userId)
    .eq("name", name)
    .eq("entity_type", entityType)
    .single();

  if (existing) {
    // Update mention count - fetch current value and increment manually
    // (supabase.sql is not a valid client API)
    const { data: currentEntity } = await supabase
      .from("memory_entities")
      .select("mention_count")
      .eq("id", existing.id)
      .single();

    await supabase
      .from("memory_entities")
      .update({
        mention_count: (currentEntity?.mention_count || 0) + 1,
        last_mentioned_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    return existing.id;
  }

  // Create new entity with embedding
  const embedding = await generateEmbedding(
    `${entityType}: ${name}`,
    ai
  );

  const { data: newEntity, error } = await supabase
    .from("memory_entities")
    .insert({
      user_id: userId,
      name,
      entity_type: entityType,
      embedding: embedding ? `[${embedding.join(",")}]` : null,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating entity:", error);
    throw error;
  }

  return newEntity.id;
}

async function createEntityRelationship(
  supabase: any,
  userId: string,
  sourceEntityId: string,
  targetEntityId: string,
  relationshipType: string,
  relationshipText: string,
  sourceMemoryId: string | null, // Made optional - can be null
  ai: GoogleGenAI
): Promise<void> {
  // Check if relationship already exists
  const { data: existing } = await supabase
    .from("entity_relationships")
    .select("id")
    .eq("source_entity_id", sourceEntityId)
    .eq("target_entity_id", targetEntityId)
    .eq("relationship_type", relationshipType)
    .eq("is_valid", true)
    .single();

  if (existing) {
    return; // Relationship already exists
  }

  // Generate embedding for semantic triplet retrieval
  const embedding = await generateEmbedding(relationshipText, ai);

  await supabase.from("entity_relationships").insert({
    user_id: userId,
    source_entity_id: sourceEntityId,
    target_entity_id: targetEntityId,
    relationship_type: relationshipType,
    relationship_text: relationshipText,
    embedding: embedding ? `[${embedding.join(",")}]` : null,
    source_memory_id: sourceMemoryId, // Can be null
  });
}

// ============================================
// Core Extraction Logic (can run async in background)
// ============================================

interface ExtractionResponse {
  success: boolean;
  memories_added: number;
  memories_updated: number;
  memories_deleted: number;
  memories_noop: number;
  entities_created: number;
  operations: Array<{ operation: string; content: string; id?: string }>;
  entities: Array<{ triplet: string; created: boolean }>;
  memory_level: string;
  chunks_processed?: number;
  message?: string;
  code?: string;
  error?: string;
}

/**
 * Extract memories from a single content chunk
 */
async function extractFromChunk(
  ai: GoogleGenAI,
  supabase: any,
  user_id: string,
  chunk: ContentChunk,
  memory_level: "session" | "user",
  conversation_id: string | undefined,
  conversationSummary: string | null,
  previousEntities: string[] // Entity names from previous chunks for context
): Promise<{
  memories: ExtractedMemory[];
  entities: EntityTriplet[];
  error?: string;
}> {
  // Build context for this chunk
  let contextParts: string[] = [];
  
  // Add conversation summary if available
  if (conversationSummary) {
    contextParts.push(`[Conversation Summary]\n${conversationSummary}`);
  }
  
  // Add chunk metadata
  if (chunk.totalChunks > 1) {
    contextParts.push(`[Chunk ${chunk.chunkIndex + 1} of ${chunk.totalChunks}]`);
    if (chunk.dateContext) {
      contextParts.push(`[Date Context: ${chunk.dateContext}]`);
    }
    if (previousEntities.length > 0) {
      contextParts.push(`[Previously mentioned entities: ${previousEntities.slice(-10).join(", ")}]`);
    }
  }
  
  // Add the actual content
  contextParts.push(`[Content to Extract From]\n${chunk.content}`);
  
  const fullContext = contextParts.join("\n\n---\n\n");
  
  try {
    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: EXTRACTION_PROMPT + "\n\n" + fullContext,
      config: {
        temperature: 1,
        topP: 0.8,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
      },
    });

    const responseText = result.text;
    if (!responseText) {
      return { memories: [], entities: [] };
    }

    const extractionResult = safeParseJson(responseText);
    return {
      memories: extractionResult.memories || [],
      entities: extractionResult.entities || [],
    };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`Chunk ${chunk.chunkIndex + 1} extraction error:`, errorMessage);
    
    if (errorMessage.includes("429") || errorMessage.includes("503")) {
      return { memories: [], entities: [], error: "RATE_LIMITED" };
    }
    
    return { memories: [], entities: [], error: errorMessage };
  }
}

async function performMemoryExtraction(
  ai: GoogleGenAI,
  supabase: any,
  user_id: string,
  conversation_id: string | undefined,
  messages: Message[],
  memory_level: "session" | "user",
  recency_window: number
): Promise<ExtractionResponse> {
  console.log(`Memory extraction for user: ${user_id}, level: ${memory_level}`);

  // ============================================
  // PHASE 0: PREPARE CONTEXT & CHUNK IF NEEDED
  // ============================================

  // Get conversation summary (global context)
  let conversationSummary: string | null = null;
  if (conversation_id) {
    conversationSummary = await getConversationSummary(supabase, conversation_id);
  }

  // Get the user content to extract from
  const recentMessages = messages.slice(-recency_window);
  const userContent = recentMessages
    .filter((m: Message) => m.role === "user")
    .map((m: Message) => m.content)
    .join("\n\n");
  
  // Chunk the content if it's too long
  const chunks = chunkContent(userContent, 1500);
  console.log(`Content split into ${chunks.length} chunk(s)`);

  // ============================================
  // PHASE 1: EXTRACTION (with chunking support)
  // ============================================

  const allMemories: ExtractedMemory[] = [];
  const allEntities: EntityTriplet[] = [];
  const previousEntities: string[] = [];
  let rateLimited = false;

  for (const chunk of chunks) {
    console.log(`Processing chunk ${chunk.chunkIndex + 1}/${chunk.totalChunks}${chunk.dateContext ? ` (${chunk.dateContext})` : ""}`);
    
    const chunkResult = await extractFromChunk(
      ai,
      supabase,
      user_id,
      chunk,
      memory_level,
      conversation_id,
      conversationSummary,
      previousEntities
    );
    
    if (chunkResult.error === "RATE_LIMITED") {
      rateLimited = true;
      break;
    }
    
    // Accumulate results
    allMemories.push(...chunkResult.memories);
    allEntities.push(...chunkResult.entities);
    
    // Track entities for next chunk's context
    for (const mem of chunkResult.memories) {
      if (mem.entity_name) previousEntities.push(mem.entity_name);
      if (mem.related_entities) previousEntities.push(...mem.related_entities);
    }
    for (const ent of chunkResult.entities) {
      previousEntities.push(ent.source_entity, ent.target_entity);
    }
    
    // Small delay between chunks to avoid rate limiting
    if (chunk.chunkIndex < chunks.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }

  if (rateLimited) {
    return {
      success: false,
      memories_added: 0,
      memories_updated: 0,
      memories_deleted: 0,
      memories_noop: 0,
      entities_created: 0,
      operations: [],
      entities: [],
      memory_level,
      chunks_processed: chunks.length,
      message: "API rate limited",
      code: "RATE_LIMITED",
    };
  }

  console.log(`Extracted ${allMemories.length} memories and ${allEntities.length} entity triplets from ${chunks.length} chunk(s)`);

  if (allMemories.length === 0 && allEntities.length === 0) {
    return {
      success: true,
      memories_added: 0,
      memories_updated: 0,
      memories_deleted: 0,
      memories_noop: 0,
      entities_created: 0,
      operations: [],
      entities: [],
      memory_level,
      chunks_processed: chunks.length,
      message: "No memories to extract",
    };
  }

  // ============================================
  // PHASE 2: UPDATE (Mem0-style tool calling)
  // ============================================

  const operationResults: Array<{
    operation: string;
    content: string;
    id?: string;
  }> = [];
  const memoryIdMap: Record<string, string> = {};

  for (const memory of allMemories) {
    try {
      // Generate embedding for the extracted memory
      const embedding = await generateEmbedding(memory.content, ai);

      // Find similar existing memories
      let similarMemories: Array<{ id: string; content: string; similarity: number }> = [];
      if (embedding) {
        similarMemories = await findSimilarMemories(supabase, user_id, embedding, 0.7);
      }

      // Use LLM tool calling to decide operation
      let operation: MemoryOperation;
      
      if (similarMemories.length > 0) {
        // Ask LLM to decide operation based on similar memories
        try {
          const updateResult = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: UPDATE_PROMPT +
              "\n\nInput:\n" +
              JSON.stringify(
                {
                  extracted: memory,
                  similar_memories: similarMemories.map((m) => ({
                    id: m.id,
                    content: m.content,
                    similarity: m.similarity,
                  })),
                },
                null,
                2
              ),
            config: {
              temperature: 1,
              maxOutputTokens: 1024,
              responseMimeType: "application/json",
            },
          });

          const opText = updateResult.text;
          operation = opText ? JSON.parse(opText) : { operation: "ADD", memory_content: memory.content, reasoning: "Default" };
        } catch {
          // Default to ADD if LLM fails
          operation = { operation: "ADD", memory_content: memory.content, reasoning: "LLM error, defaulting to ADD" };
        }
      } else {
        // No similar memories, definitely ADD
        operation = { operation: "ADD", memory_content: memory.content, reasoning: "No similar memories found" };
      }

      console.log(`Memory operation: ${operation.operation} - ${memory.content.substring(0, 50)}...`);

      // Execute the operation
      if (operation.operation === "NOOP") {
        operationResults.push({ operation: "NOOP", content: memory.content });
        continue;
      }

      if (operation.operation === "DELETE" && operation.existing_memory_id) {
        await supabase
          .from("memories")
          .update({ is_active: false })
          .eq("id", operation.existing_memory_id);

        operationResults.push({
          operation: "DELETE",
          content: memory.content,
          id: operation.existing_memory_id,
        });
        continue;
      }

      if (operation.operation === "UPDATE" && operation.existing_memory_id) {
        const contentToStore = operation.merged_content || memory.content;
        const newEmbedding = await generateEmbedding(contentToStore, ai);

        // Update existing memory
        await supabase
          .from("memories")
          .update({
            content: contentToStore,
            updated_at: new Date().toISOString(),
          })
          .eq("id", operation.existing_memory_id);

        // Update embedding
        if (newEmbedding) {
          await supabase
            .from("memory_embeddings")
            .upsert(
              {
                memory_id: operation.existing_memory_id,
                embedding: `[${newEmbedding.join(",")}]`,
              },
              { onConflict: "memory_id" }
            );
        }

        operationResults.push({
          operation: "UPDATE",
          content: contentToStore,
          id: operation.existing_memory_id,
        });

        if (memory.entity_name) {
          memoryIdMap[memory.entity_name] = operation.existing_memory_id;
        }
        continue;
      }

      // ADD operation (for both "user" and "session" levels)
      if (memory_level === "session") {
        // Add to session memories (short-term)
        const { data: sessionMem } = await supabase
          .from("session_memories")
          .insert({
            user_id,
            conversation_id,
            content: memory.content,
            entity_type: memory.entity_type,
            entity_name: memory.entity_name,
            importance_score: memory.importance,
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24h expiry
          })
          .select()
          .single();

        operationResults.push({
          operation: "ADD_SESSION",
          content: memory.content,
          id: sessionMem?.id,
        });
      } else {
        // Add to long-term memories - use safe date parsing
        const { data: newMemory, error: insertError } = await supabase
          .from("memories")
          .insert({
            user_id,
            content: memory.content,
            entity_type: memory.entity_type,
            entity_name: memory.entity_name,
            is_time_related: memory.is_temporal,
            memory_timestamp: safeParseDate(memory.timestamp_reference),
          })
          .select()
          .single();

        if (insertError) {
          console.error("Error inserting memory:", insertError);
          continue;
        }

        // Add embedding
        if (embedding) {
          await supabase.from("memory_embeddings").insert({
            memory_id: newMemory.id,
            embedding: `[${embedding.join(",")}]`,
          });
        }

        operationResults.push({
          operation: "ADD",
          content: memory.content,
          id: newMemory.id,
        });

        if (memory.entity_name) {
          memoryIdMap[memory.entity_name] = newMemory.id;
        }
        memoryIdMap[memory.content] = newMemory.id;
      }
    } catch (memoryError) {
      console.error(`Error processing memory "${memory.content?.substring(0, 50)}...":`, memoryError);
      // Continue processing other memories even if one fails
      continue;
    }
  }

  // ============================================
  // PHASE 3: GRAPH MEMORY (Entity Relationships)
  // ============================================

  const entityResults: Array<{ triplet: string; created: boolean }> = [];

  for (const triplet of allEntities) {
    try {
      // Get or create source entity
      const sourceEntityId = await getOrCreateEntity(
        supabase,
        user_id,
        triplet.source_entity,
        triplet.source_type,
        ai
      );

      // Get or create target entity
      const targetEntityId = await getOrCreateEntity(
        supabase,
        user_id,
        triplet.target_entity,
        triplet.target_type,
        ai
      );

      // Create relationship
        const relationshipText = `${triplet.source_entity} ${triplet.relationship} ${triplet.target_entity}`;
        
        // Find a source memory to link to (optional - can be null)
        const sourceMemoryId = Object.values(memoryIdMap)[0] || null;
        
        // Always create entity relationship - sourceMemoryId is optional
        await createEntityRelationship(
          supabase,
          user_id,
          sourceEntityId,
          targetEntityId,
          triplet.relationship,
          relationshipText,
          sourceMemoryId,
          ai
        );

      entityResults.push({
        triplet: relationshipText,
        created: true,
      });
    } catch (error) {
      console.error("Error creating entity relationship:", error);
      entityResults.push({
        triplet: `${triplet.source_entity} ${triplet.relationship} ${triplet.target_entity}`,
        created: false,
      });
    }
  }

  // ============================================
  // Return Results
  // ============================================

  const addedCount = operationResults.filter(
    (r) => r.operation === "ADD" || r.operation === "ADD_SESSION"
  ).length;
  const updatedCount = operationResults.filter((r) => r.operation === "UPDATE").length;
  const deletedCount = operationResults.filter((r) => r.operation === "DELETE").length;
  const noopCount = operationResults.filter((r) => r.operation === "NOOP").length;

  console.log(
    `Extraction complete: ${addedCount} added, ${updatedCount} updated, ${deletedCount} deleted, ${noopCount} noop, ${entityResults.length} entities from ${chunks.length} chunk(s)`
  );

  return {
    success: true,
    memories_added: addedCount,
    memories_updated: updatedCount,
    memories_deleted: deletedCount,
    memories_noop: noopCount,
    entities_created: entityResults.filter((e) => e.created).length,
    operations: operationResults,
    entities: entityResults,
    memory_level,
    chunks_processed: chunks.length,
  };
}

// ============================================
// Main HTTP Handler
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
      user_id,
      conversation_id,
      messages,
      memory_level = "user",
      recency_window = 10,
      async_mode = false, // Must be sync - Deno runtime kills background work after response is sent
    }: ExtractionRequest = await req.json();

    if (!user_id || !messages || messages.length === 0) {
      throw new Error("user_id and messages are required");
    }

    // ============================================
    // ASYNC MODE: Fire and forget (like generate-summary)
    // ============================================
    if (async_mode) {
      // Start extraction in background without awaiting
      performMemoryExtraction(
        ai,
        supabase,
        user_id,
        conversation_id,
        messages,
        memory_level,
        recency_window
      ).catch((error) => {
        console.error("[ASYNC] Memory extraction failed:", error);
      });

      return new Response(
        JSON.stringify({
          success: true,
          async: true,
          message: "Memory extraction started in background",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ============================================
    // SYNC MODE: Wait for results
    // ============================================
    const result = await performMemoryExtraction(
      ai,
      supabase,
      user_id,
      conversation_id,
      messages,
      memory_level,
      recency_window
    );

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: result.success ? 200 : 500,
    });
  } catch (error) {
    console.error("Memory extraction error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
