# Pensieve Memory System - Mem0 Enhanced Architecture

This document describes the enhanced memory system inspired by the Mem0 paper (arXiv:2504.19413).

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Chat Function (v2)                        │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │   Summary   │  │   Memory     │  │      Response           │ │
│  │   Context   │  │   Retrieval  │  │      Generation         │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│   Generate    │    │    Memory     │    │   Query       │
│   Summary     │    │   Extract v2  │    │  Memories v2  │
│  (5+ msgs)    │    │  (Two-Phase)  │    │ (Dual Retr.)  │
└───────────────┘    └───────────────┘    └───────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
     ┌────────────┐  ┌────────────┐  ┌────────────────┐
     │  Session   │  │  Long-term │  │  Graph Memory  │
     │  Memories  │  │  Memories  │  │  (Entities &   │
     │  (24h TTL) │  │ (768-dim)  │  │  Relationships)│
     └────────────┘  └────────────┘  └────────────────┘
              │               │               │
              └───────┬───────┴───────────────┘
                      ▼
              ┌────────────────┐
              │  Consolidation │
              │  & Promotion   │
              └────────────────┘
```

## Key Features Implemented

### 1. Two-Phase Memory Pipeline (Like Mem0)

**Phase 1: Extraction**
- Analyzes conversation with context (summary + recent messages)
- Extracts atomic facts with importance scores
- Identifies entities and relationships (graph memory)
- **Smart content chunking**: Auto-detects diary format (date headers) or falls back to paragraph-based chunking
- **Context preservation**: Entity names from previous chunks are passed to maintain context across chunks

**Phase 2: Update**
- Uses LLM tool calling for ADD/UPDATE/DELETE/NOOP decisions
- Compares against similar existing memories (threshold 0.7)
- Handles semantic deduplication
- Safe date parsing (invalid/relative dates become null)

### 2. Multi-Level Memory (Like Mem0)

| Level | Description | TTL | Storage |
|-------|-------------|-----|---------|
| Session | Short-term, conversation-specific | 24h | `session_memories` |
| User (Long-term) | Persistent user facts | Forever | `memories` |

Session memories can be **promoted** to long-term based on:
- Importance score (auto-promote if >= 0.8)
- LLM evaluation (for scores 0.5-0.8)
- Access patterns

### 3. Graph Memory (Like Mem0g)

**Entities Table** (`memory_entities`):
- Stores named entities (Person, Location, Organization, etc.)
- Each entity has an embedding for semantic matching
- Tracks mention count and last mentioned timestamp

**Relationships Table** (`entity_relationships`):
- Stores triplets: (source_entity, relationship_type, target_entity)
- Each relationship has an embedding for semantic triplet retrieval
- Supports conflict detection and invalidation

### 4. Dual Retrieval (Like Mem0g)

| Method | Description |
|--------|-------------|
| Vector | Standard semantic similarity on memory embeddings (768-dim HNSW) |
| Entity-Centric | Find matching entities, then retrieve related memories |
| Semantic Triplet | Match query against relationship triplet embeddings |
| Dual | Combines vector + entity-centric for best results (default) |

**Temporal Prioritization**: Memories with similar similarity scores (within 0.05) are sorted by recency (updated_at). The system generates temporal hints to guide the LLM when conflicting information exists.

### 5. Conversation Summarization

- Summary generation triggered every 5+ new messages
- Summaries used as global context for extraction
- Reduces token usage significantly
- Summaries have their own embeddings for semantic retrieval

### 6. Memory Consolidation

- Identifies clusters of similar memories
- LLM decides: merge, summarize, or dedupe
- Creates consolidation records for tracking

## Edge Functions

| Function | Purpose |
|----------|---------|
| `chat-v2` | Enhanced chat with memory retrieval, streaming, and async summary/extraction triggering |
| `memory-extract-v2` | Two-phase extraction with smart content chunking and LLM tool calling |
| `query-memories-v2` | Dual retrieval with graph memory support and temporal prioritization |
| `generate-summary` | Conversation summarization (every 5+ new messages) |
| `consolidate-memories` | Merge similar memories via LLM |
| `promote-session-memories` | Session → Long-term memory promotion |

## Database Schema (768-dim HNSW)

All embeddings use 768 dimensions with `gemini-embedding-001` for HNSW index compatibility.

### New Tables

```sql
-- Conversation summaries
conversation_summaries (
  id, user_id, conversation_id, summary, 
  summary_embedding vector(768), message_count, token_count
)

-- Session memories (multi-level)
session_memories (
  id, user_id, conversation_id, content, 
  entity_type, entity_name, importance_score,
  access_count, promoted_to_memory_id, expires_at
)

-- Entity nodes (graph memory)
memory_entities (
  id, user_id, name, entity_type, description,
  embedding vector(768), mention_count, last_mentioned_at
)

-- Entity relationships (graph edges)
entity_relationships (
  id, user_id, source_entity_id, target_entity_id,
  relationship_type, relationship_text, embedding vector(768),
  source_memory_id, is_valid
)

-- Memory embeddings (separated for HNSW efficiency)
memory_embeddings (
  id, memory_id, embedding vector(768), model_version
)

-- Consolidation tracking
memory_consolidations (
  id, user_id, consolidated_memory_id, 
  source_memory_ids, consolidation_type
)
```

### New Functions

```sql
-- Dual retrieval (vector + entity)
dual_retrieval_memories(query_embedding vector(768), filter_user_id uuid, match_threshold float, match_count int)

-- Entity-centric search
get_entity_centric_memories(query_embedding vector(768), filter_user_id uuid, match_threshold float, match_count int)

-- Semantic triplet search
match_semantic_triplets(query_embedding vector(768), filter_user_id uuid, match_threshold float, match_count int)

-- Optimized memory search with embeddings table
match_memories_optimized(query_embedding vector(768), match_threshold float, match_count int, filter_user_id uuid)

-- Memory consolidation candidates
get_memories_for_consolidation(filter_user_id uuid, similarity_threshold float, min_cluster_size int)

-- Promote session memory to long-term
promote_session_memory(session_memory_id uuid, target_user_id uuid)
```

## Frontend Hook

```typescript
import { useMemoriesV2 } from '@/hooks/useMemoriesV2';

const {
  // State
  memories,
  sessionMemories,
  loading,

  // Basic operations
  fetchMemories,
  fetchSessionMemories,
  deleteMemory,
  clearAllMemories,

  // Advanced Mem0-style operations
  queryMemories,        // Dual retrieval with temporal prioritization
  consolidateMemories,  // Merge similar
  promoteSessionMemories, // Session → Long-term
  generateSummary,      // Force summary generation
  getEntityGraph,       // For visualization
} = useMemoriesV2();

// Example: Query with dual retrieval
const result = await queryMemories("What are my dietary preferences?", {
  retrievalMethod: 'dual',
  includeGraph: true,
  includeSessionMemories: true,
  matchThreshold: 0.5,
  matchCount: 10,
});

// Result includes temporal_hint for handling conflicting memories
if (result.temporal_hint) {
  console.log("Temporal guidance:", result.temporal_hint);
}
```

## Performance Comparison with Original

| Aspect | Original | Mem0-Enhanced |
|--------|----------|---------------|
| Context for Extraction | Full messages | Summary + last 10 messages + chunking |
| Deduplication | Fixed 0.78 threshold | LLM tool calling (threshold 0.7) |
| Retrieval | Vector only | Dual (vector + entity) + temporal prioritization |
| Memory Levels | User only | Session + User |
| Graph Memory | Basic relationships | Full entity graph with triplet embeddings |
| Consolidation | None | LLM-driven merge |
| Embedding Dimensions | Variable | Fixed 768-dim for HNSW |
| Long Content | Single pass | Smart chunking (diary/paragraph) |

## Migration

1. Run the consolidated schema migration:
   ```bash
   supabase db push
   ```

2. Deploy new edge functions:
   ```bash
   supabase functions deploy chat-v2
   supabase functions deploy memory-extract-v2
   supabase functions deploy query-memories-v2
   supabase functions deploy generate-summary
   supabase functions deploy consolidate-memories
   supabase functions deploy promote-session-memories
   ```

3. Update frontend to use v2 hooks and functions

## Technical Details

### Google Gemini SDK

All edge functions use the new Google Gemini SDK (`@google/genai@1.39.0`):

```typescript
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });

// Embedding generation (768 dimensions)
const result = await ai.models.embedContent({
  model: "gemini-embedding-001",
  contents: text,
  config: { outputDimensionality: 768 },
});

// LLM generation
const result = await ai.models.generateContent({
  model: "gemini-3-flash-preview",
  contents: prompt,
  config: { temperature: 1, topP: 0.95, maxOutputTokens: 2048 },
});

// Streaming with web search
const result = await ai.models.generateContentStream({
  model: "gemini-3-flash-preview",
  contents: chatHistory,
  config: {
    systemInstruction: systemPrompt,
    tools: [{ googleSearch: {} }],
  },
});
```

### Content Chunking

The memory extraction function automatically handles long content:

1. **Diary Detection**: Scans for date header patterns (multiple formats supported)
2. **Smart Splitting**: Chunks by dates or paragraphs, keeping entries together
3. **Context Preservation**: Passes entity names from previous chunks
4. **Rate Limiting**: 200ms delay between chunks to avoid API rate limits

## Future Enhancements

1. **Hierarchical Memory**: RAPTOR-style tree summarization
2. **Temporal Reasoning**: Better date/time extraction and queries
3. **Memory Decay**: Ebbinghaus forgetting curve implementation
4. **Agent State**: Third memory level for AI personality/state
5. **Memory States**: Support for `active`, `paused`, `archived`, `deleted` states (schema ready)
