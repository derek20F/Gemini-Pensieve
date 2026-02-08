# Pensieve - Project Specification

## Executive Summary

**Pensieve** is a personal AI companion application with an advanced Mem0-inspired memory architecture. It provides users with a persistent, intelligent chat companion that remembers conversations, learns user preferences, and builds a semantic knowledge graph over time. The app features multi-level memory (session → long-term), entity relationship extraction, and graph-based memory visualization.

---

## Table of Contents

1. [Project Goals](#project-goals)
2. [Tech Stack](#tech-stack)
3. [Architecture Overview](#architecture-overview)
4. [Database Schema](#database-schema)
5. [Core Features](#core-features)
6. [Frontend Pages & Components](#frontend-pages--components)
7. [Backend Edge Functions](#backend-edge-functions)
8. [Memory System (Mem0 Architecture)](#memory-system-mem0-architecture)
9. [Authentication & Authorization](#authentication--authorization)
10. [Internationalization](#internationalization)
11. [API Reference](#api-reference)
12. [Environment Variables](#environment-variables)
13. [Development Setup](#development-setup)
14. [Deployment](#deployment)

---

## Project Goals

1. **Personal AI Companion**: Create a customizable AI chat companion with unique personality (MBTI-based), appearance (AI-generated avatar), and name
2. **Persistent Memory**: Remember user facts, preferences, relationships, and experiences across conversations
3. **Graph-Based Knowledge**: Build and visualize entity relationships (people, places, events, preferences)
4. **Multi-Level Memory**: Support session-level short-term memory with promotion to long-term storage
5. **Semantic Retrieval**: Use dual retrieval (vector + entity-centric) for contextually relevant responses
6. **Multi-Language Support**: Support 10 major world languages

---

## Tech Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| **React 18** | UI framework |
| **TypeScript** | Type-safe development |
| **Vite** | Build tool and dev server |
| **React Router v6** | Client-side routing |
| **TanStack React Query** | Server state management & caching |
| **shadcn/ui + Radix UI** | Component library (accessible primitives) |
| **Tailwind CSS** | Utility-first styling |
| **Lucide React** | Icon library |
| **react-force-graph-2d** | Memory graph visualization |
| **react-markdown** | Markdown rendering in chat |
| **Sonner** | Toast notifications |
| **Zod** | Schema validation |
| **React Hook Form** | Form management |

### Backend
| Technology | Purpose |
|------------|---------|
| **Supabase** | Backend-as-a-Service (Auth, Database, Edge Functions) |
| **PostgreSQL + pgvector** | Relational DB with vector embeddings |
| **Deno** | Runtime for Edge Functions |
| **Google Gemini API** | LLM for chat, memory extraction, embeddings, image generation |

### AI/ML
| Model | Purpose |
|-------|---------|
| **gemini-3-flash-preview** | Main chat model (fast, streaming) |
| **gemini-embedding-001** | Text embeddings (768 dimensions for HNSW index) |
| **gemini-3-pro-image-preview** | Avatar image generation |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React + Vite)                      │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │  Auth Page  │  │  Chat Page   │  │   Memory Graph Page     │ │
│  │  Onboarding │  │  Settings    │  │   (Force Graph 2D)      │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                  SUPABASE EDGE FUNCTIONS (Deno)                  │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │   chat-v2   │  │memory-extract│  │   query-memories-v2     │ │
│  │  (Streaming)│  │    -v2       │  │   (Dual Retrieval)      │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │  generate-  │  │consolidate-  │  │  promote-session-       │ │
│  │  summary    │  │  memories    │  │     memories            │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │generate-pet-│  │delete-memory │  │   sync-interests        │ │
│  │  avatar     │  │              │  │                         │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                 SUPABASE POSTGRESQL + PGVECTOR                   │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │  memories   │  │   messages   │  │   conversations         │ │
│  │  (+ embeds) │  │              │  │                         │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │  session_   │  │ memory_      │  │   entity_               │ │
│  │  memories   │  │ entities     │  │   relationships         │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐ │
│  │conversation_│  │ai_companions │  │   profiles              │ │
│  │  summaries  │  │              │  │                         │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### Core Tables

#### `profiles`
Stores user profile information.
```sql
profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id),
  display_name TEXT,
  interests TEXT[],               -- User's stated interests
  language TEXT,                  -- Preferred language code
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
```

#### `ai_companions`
Stores the user's AI companion configuration.
```sql
ai_companions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  name TEXT NOT NULL,             -- Companion's name
  gender TEXT,                    -- male | female | neutral
  mbti TEXT,                      -- 16 MBTI types for personality
  proactivity_level INTEGER,      -- 1-5 scale
  avatar_base64 TEXT,             -- AI-generated avatar image
  system_prompt TEXT,             -- Custom system prompt
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
```

#### `conversations`
Stores chat conversation metadata.
```sql
conversations (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  title TEXT,                     -- Auto-generated from first message
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
```

#### `messages`
Stores individual chat messages.
```sql
messages (
  id UUID PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id),
  role TEXT,                      -- user | assistant
  content TEXT,
  emotion TEXT,                   -- Optional emotion tag
  created_at TIMESTAMPTZ
)
```

### Memory Tables (Mem0 Architecture)

#### `memories`
Long-term user memories with versioning.
```sql
memories (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  content TEXT NOT NULL,          -- The memory fact
  entity_type TEXT,               -- person | place | event | preference | fact | temporal
  entity_name TEXT,               -- Named entity if applicable
  is_active BOOLEAN DEFAULT true, -- Soft delete flag
  version INTEGER DEFAULT 1,      -- For versioning
  superseded_by UUID,             -- Points to newer version
  mention_count INTEGER DEFAULT 1,-- How often accessed
  embedding vector(768),          -- Semantic embedding
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
```

#### `session_memories`
Short-term session memories (24h TTL).
```sql
session_memories (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  conversation_id UUID REFERENCES conversations(id),
  content TEXT NOT NULL,
  entity_type TEXT,
  entity_name TEXT,
  importance_score FLOAT,         -- 0-1 for promotion decision
  access_count INTEGER DEFAULT 0,
  promoted_to_memory_id UUID,     -- If promoted to long-term
  is_active BOOLEAN DEFAULT true,
  expires_at TIMESTAMPTZ,         -- TTL (default 24h)
  created_at TIMESTAMPTZ
)
```

#### `memory_entities`
Graph nodes representing entities.
```sql
memory_entities (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  name TEXT NOT NULL,
  entity_type TEXT NOT NULL,      -- Person | Location | Organization | Concept | Event
  description TEXT,
  embedding vector(768),          -- For semantic entity matching
  mention_count INTEGER DEFAULT 1,
  last_mentioned_at TIMESTAMPTZ,
  UNIQUE(user_id, name, entity_type)
)
```

#### `entity_relationships`
Graph edges representing relationships between entities.
```sql
entity_relationships (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  source_entity_id UUID REFERENCES memory_entities(id),
  target_entity_id UUID REFERENCES memory_entities(id),
  relationship_type TEXT NOT NULL,  -- lives_in, works_at, knows, etc.
  relationship_text TEXT,           -- Natural language description
  embedding vector(768),            -- For semantic triplet retrieval
  confidence FLOAT DEFAULT 1.0,
  source_memory_id UUID,            -- Origin memory
  is_valid BOOLEAN DEFAULT true
)
```

#### `memory_relationships`
Direct memory-to-memory links.
```sql
memory_relationships (
  id UUID PRIMARY KEY,
  source_memory_id UUID REFERENCES memories(id),
  target_memory_id UUID REFERENCES memories(id),
  relationship_type TEXT,         -- relates_to | contradicts | supports | temporal_sequence | supersedes
  weight FLOAT DEFAULT 1.0,
  is_valid BOOLEAN DEFAULT true
)
```

#### `conversation_summaries`
Async-generated conversation summaries.
```sql
conversation_summaries (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  conversation_id UUID REFERENCES conversations(id) UNIQUE,
  summary TEXT NOT NULL,
  summary_embedding vector(768),  -- For semantic retrieval
  message_count INTEGER,          -- Messages summarized
  token_count INTEGER,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
```

#### `memory_consolidations`
Tracks memory merge operations.
```sql
memory_consolidations (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  consolidated_memory_id UUID REFERENCES memories(id),
  source_memory_ids UUID[],       -- Original memories merged
  consolidation_type TEXT,        -- merge | summarize | dedupe
  original_token_count INTEGER,
  consolidated_token_count INTEGER
)
```

### Database Functions (RPC)

| Function | Purpose |
|----------|---------|
| `match_memories_optimized` | Vector similarity search on memories |
| `dual_retrieval_memories` | Combined vector + entity-centric retrieval |
| `get_entity_centric_memories` | Find entities → get related memories |
| `match_semantic_triplets` | Match query against relationship embeddings |
| `get_memories_for_consolidation` | Find similar memory clusters |

---

## Core Features

### 1. Authentication
- Email/password sign-up and sign-in via Supabase Auth
- Session management with automatic refresh
- Protected routes for authenticated pages

### 2. Onboarding Flow (5 Steps)
1. **Language Selection**: Choose from 10 supported languages
2. **Companion Naming & Gender**: Name your AI companion, select gender style
3. **Personality (MBTI)**: Select 1 of 16 MBTI types + proactivity level (1-5)
4. **Appearance**: Describe appearance → AI generates avatar image
5. **User Profile**: Display name + interests (comma-separated)

### 3. Chat Interface
- **Streaming responses**: Real-time token streaming from LLM
- **Conversation management**: Create, list, switch, delete conversations
- **Sidebar**: Grouped by Today/Yesterday/This Week/Older
- **Memory-augmented responses**: LLM receives relevant memories in system prompt
- **Async processing**: Memory extraction and summary generation happen in background

### 4. Memory System
- **Automatic extraction**: Extract facts, preferences, entities from conversations
- **Two-phase pipeline**: Extract → Compare → ADD/UPDATE/DELETE/NOOP
- **Multi-level storage**: Session (24h TTL) → Long-term (permanent)
- **Graph memory**: Entity nodes + relationship edges
- **Dual retrieval**: Vector similarity + entity-centric search

### 5. Memory Graph Visualization
- **Force-directed graph**: Interactive 2D visualization
- **Node colors by entity type**: Person (purple), Place (cyan), Event (amber), etc.
- **Subgraph export**: Select center node + radius → export JSON
- **Click to inspect**: View memory details in sidebar panel

### 6. Settings
- **User Interests**: Edit comma-separated interests
- **Companion Personality**: Change MBTI type
- **Companion Appearance**: Regenerate AI avatar
- **Language**: Change interface language

### 7. Internationalization
- 10 supported languages: English, Chinese, Hindi, Spanish, French, Arabic, Bengali, Portuguese, Russian, Japanese
- Language context provider with translation keys
- Persisted to user profile

---

## Frontend Pages & Components

### Pages (`src/pages/`)

| Page | Route | Description |
|------|-------|-------------|
| `Auth.tsx` | `/auth` | Login/signup form |
| `Onboarding.tsx` | `/onboarding` | 5-step companion setup wizard |
| `Chat.tsx` | `/chat`, `/chat/:conversationId` | Main chat interface |
| `MemoryGraph.tsx` | `/memories` | Interactive memory graph visualization |
| `Settings.tsx` | `/settings` | User and companion settings |
| `NotFound.tsx` | `*` | 404 page |

### Key Components (`src/components/`)

| Component | Purpose |
|-----------|---------|
| `ProtectedRoute.tsx` | HOC for auth-guarded routes |
| `NavLink.tsx` | Navigation link styling |
| `chat/ChatLayout.tsx` | Main chat page layout with sidebar |
| `chat/ConversationSidebar.tsx` | Conversation list grouped by date |
| `chat/CenteredChatView.tsx` | Chat view with centered messages |
| `chat/MessageList.tsx` | Scrollable message container |
| `chat/ChatInput.tsx` | Input field with send button |
| `chat/LayeredPet.tsx` | Companion avatar display |
| `settings/LanguageSelector.tsx` | Language picker component |
| `ui/*` | shadcn/ui component library |

### Contexts (`src/contexts/`)

| Context | Purpose |
|---------|---------|
| `AuthContext.tsx` | User session state, signUp/signIn/signOut methods |
| `LanguageContext.tsx` | Current language, translation function `t` |

### Hooks (`src/hooks/`)

| Hook | Purpose |
|------|---------|
| `useAuth()` | Access auth context (user, session, loading) |
| `useMemoriesV2.ts` | Memory CRUD + advanced Mem0 operations |
| `useChatHistory.ts` | Conversation list management |
| `use-mobile.tsx` | Responsive breakpoint detection |
| `use-toast.ts` | Toast notification hook |

---

## Backend Edge Functions

All functions located in `supabase/functions/`:

### `chat-v2`
Main chat endpoint with memory-augmented responses.
- **Input**: `{ user_id, conversation_id, messages, companion_config }`
- **Process**:
  1. Query relevant memories (dual retrieval)
  2. Get conversation summary
  3. Build system prompt with persona + memories
  4. Stream LLM response
  5. Trigger async memory extraction
  6. Trigger async summary generation (every 5 messages)
- **Output**: Streaming text response

### `memory-extract-v2`
Two-phase Mem0-style memory extraction.
- **Input**: `{ user_id, conversation_id, messages, recency_window }`
- **Phase 1**: LLM extracts atomic facts + entity triplets
- **Phase 2**: For each fact, find similar memories → LLM decides ADD/UPDATE/DELETE/NOOP
- **Output**: `{ extracted_count, updated_count, entities_created }`

### `query-memories-v2`
Advanced memory retrieval with multiple methods.
- **Input**: `{ query, user_id, retrieval_method, match_threshold, match_count }`
- **Methods**:
  - `vector`: Standard embedding similarity
  - `entity`: Find matching entities → related memories
  - `triplet`: Match against relationship embeddings
  - `dual`: Combines vector + entity (default)
  - `all`: All methods combined
- **Output**: `{ memories, session_memories, entity_relationships, retrieval_stats }`

### `generate-summary`
Async conversation summarization.
- **Input**: `{ user_id, conversation_id, messages, force_update }`
- **Triggers**: Every 5 new messages or on-demand
- **Output**: Summary text with embedding stored in `conversation_summaries`

### `consolidate-memories`
Merge similar memories to reduce redundancy.
- **Input**: `{ user_id, similarity_threshold }`
- **Process**: Find clusters → LLM decides merge/summarize/dedupe
- **Output**: `{ consolidated, results[] }`

### `promote-session-memories`
Promote important session memories to long-term.
- **Input**: `{ user_id, auto_promote_threshold, llm_evaluate_threshold }`
- **Logic**:
  - Importance ≥ 0.8 → auto-promote
  - Importance 0.5-0.8 → LLM evaluates
  - Below 0.5 → expires after 24h
- **Output**: `{ promoted_count, expired_count }`

### `generate-pet-avatar`
AI avatar image generation.
- **Input**: `{ appearance, name, gender }`
- **Output**: `{ avatar_base64 }` (data URI)

### `delete-memory`
Soft-delete individual or all memories.
- **Input**: `{ memory_id, user_id }` or `{ user_id, clear_all: true }`
- **Output**: `{ success, deleted_count }`

### `sync-interests`
Sync user interests to memory graph.
- **Input**: `{ user_id, interests[] }`
- **Output**: Creates/updates memory entities for interests

---

## Memory System (Mem0 Architecture)

### Overview
The memory system is inspired by the Mem0 paper (arXiv:2504.19413), implementing:
1. **Two-Phase Extraction**: Extract facts → Decide operation
2. **Multi-Level Memory**: Session (ephemeral) → User (permanent)
3. **Graph Memory**: Entity nodes + relationship edges
4. **Dual Retrieval**: Vector + entity-centric search

### Extraction Pipeline

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Conversation   │───▶│  Phase 1:       │───▶│  Phase 2:       │
│  + Summary      │    │  Extract Facts  │    │  Decide Action  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │                       │
                              ▼                       ▼
                       ┌─────────────────┐    ┌─────────────────┐
                       │ ExtractedMemory │    │ ADD / UPDATE /  │
                       │ + EntityTriplet │    │ DELETE / NOOP   │
                       └─────────────────┘    └─────────────────┘
```

### Extracted Memory Structure
```typescript
interface ExtractedMemory {
  content: string;                    // Fact in user's original language
  entity_type: "person" | "place" | "event" | "preference" | "fact" | "temporal";
  entity_name: string | null;
  importance: number;                 // 0.3=trivial, 0.5=normal, 0.8+=core
  is_temporal: boolean;
  timestamp_reference?: string;
  related_entities?: string[];
}

interface EntityTriplet {
  source_entity: string;
  source_type: string;
  relationship: string;               // lives_in, works_at, knows, etc.
  target_entity: string;
  target_type: string;
}
```

### Importance Score Guidelines
| Score | Category | Examples |
|-------|----------|----------|
| 0.3 | Trivial | "I'm feeling tired today" |
| 0.5 | Normal | "I went to a café yesterday" |
| 0.7 | Important | "I'm learning Japanese" |
| 0.8+ | Core Identity | "My girlfriend is Mei", "I'm a software engineer" |

### Memory Levels

| Level | Storage | TTL | Promotion |
|-------|---------|-----|-----------|
| Session | `session_memories` | 24h | importance ≥ 0.8 auto-promotes |
| User (Long-term) | `memories` | Forever | Permanent, versioned |

### Retrieval Methods

| Method | How It Works |
|--------|--------------|
| **Vector** | Cosine similarity on memory embeddings |
| **Entity-Centric** | Match query to entities → fetch related memories |
| **Triplet** | Match query to relationship embeddings |
| **Dual** | Combines vector + entity (default, best results) |

---

## Authentication & Authorization

### Flow
1. User visits `/auth` for login/signup
2. Supabase Auth handles email/password
3. Session stored in `AuthContext`
4. `ProtectedRoute` wraps authenticated pages
5. Edge functions use service role key (bypass RLS for system operations)

### Row Level Security (RLS)
All tables have RLS enabled with policies like:
```sql
CREATE POLICY "Users can view their own data"
ON table_name FOR SELECT
USING (auth.uid() = user_id);
```

---

## Internationalization

### Supported Languages
| Code | Language | Native Name |
|------|----------|-------------|
| en | English | English |
| zh | Chinese | 中文 |
| hi | Hindi | हिन्दी |
| es | Spanish | Español |
| fr | French | Français |
| ar | Arabic | العربية |
| bn | Bengali | বাংলা |
| pt | Portuguese | Português |
| ru | Russian | Русский |
| ja | Japanese | 日本語 |

### Implementation
- Translations in `src/i18n/translations.ts`
- `LanguageContext` provides `t` function and current `language`
- Language persisted to `profiles.language`
- All UI strings use translation keys

---

## API Reference

### Edge Function Endpoints

Base URL: `{SUPABASE_URL}/functions/v1/{function-name}`

#### POST `/chat-v2`
```typescript
// Request
{
  user_id: string;
  conversation_id: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  companion_config?: {
    name: string;
    mbti: string;
    proactivity_level: number;
  };
}

// Response: Streaming text
```

#### POST `/memory-extract-v2`
```typescript
// Request
{
  user_id: string;
  conversation_id: string;
  messages: Array<{ role: string; content: string }>;
  memory_level?: "session" | "user";
  recency_window?: number; // Default 10
}

// Response
{
  success: boolean;
  extracted_count: number;
  operations: Array<{ operation: string; content: string }>;
}
```

#### POST `/query-memories-v2`
```typescript
// Request
{
  query: string;
  user_id: string;
  conversation_id?: string;
  match_threshold?: number;     // Default 0.5
  match_count?: number;         // Default 10
  retrieval_method?: "vector" | "entity" | "triplet" | "dual" | "all";
  include_session_memories?: boolean;
  include_graph?: boolean;
}

// Response
{
  success: boolean;
  memories: Memory[];
  session_memories?: SessionMemory[];
  entity_relationships?: EntityRelationship[];
  retrieval_stats: { vector_count, entity_count, triplet_count, session_count };
}
```

#### POST `/generate-pet-avatar`
```typescript
// Request
{
  appearance: string;  // Description like "fluffy white cat with blue eyes"
  name: string;
  gender: "male" | "female" | "neutral";
}

// Response
{
  success: boolean;
  avatar_base64: string; // data:image/png;base64,...
}
```

---

## Environment Variables

### Frontend (`.env`)
```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJ...  # Anon key
```

### Supabase Edge Functions
Set in Supabase Dashboard → Edge Functions → Secrets:
```bash
GOOGLE_API_KEY=your-gemini-api-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # Service role key
```

---

## Development Setup

### Prerequisites
- Node.js 18+
- npm or bun
- Supabase CLI
- Google Cloud account with Gemini API access

### Installation
```bash
# Clone repository
git clone <repo-url>
cd pensieve

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Supabase credentials

# Start development server
npm run dev
```

### Commands
| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server (port 8080) |
| `npm run build` | Production build |
| `npm run test` | Run Vitest tests |
| `npm run test:watch` | Watch mode for tests |
| `npm run lint` | ESLint check |

### Supabase Development
```bash
# Link to Supabase project
supabase link --project-ref <project-id>

# Run migrations
supabase db push

# Deploy edge functions
supabase functions deploy chat-v2
supabase functions deploy memory-extract-v2
supabase functions deploy query-memories-v2
supabase functions deploy generate-summary
supabase functions deploy consolidate-memories
supabase functions deploy promote-session-memories
supabase functions deploy generate-pet-avatar
supabase functions deploy delete-memory
supabase functions deploy sync-interests
```

---

## Deployment

### Frontend Deployment
1. Build: `npm run build`
2. Deploy `dist/` folder to any static hosting (Vercel, Netlify, etc.)
3. Set environment variables in hosting platform

### Supabase Configuration
1. Enable required extensions: `vector` (pgvector)
2. Run all migrations in order
3. Deploy all edge functions
4. Set edge function secrets (GOOGLE_API_KEY)
5. Configure RLS policies (auto-created by migrations)

### Production Checklist
- [ ] Set strong RLS policies
- [ ] Enable Supabase Auth email confirmation
- [ ] Configure rate limiting
- [ ] Set up monitoring/logging
- [ ] Enable SSL/TLS
- [ ] Configure CORS for production domains

---

## Future Enhancements (Planned)

1. **Hierarchical Memory**: RAPTOR-style tree summarization for long conversations
2. **Temporal Reasoning**: Better date/time extraction and temporal queries
3. **Memory Decay**: Ebbinghaus forgetting curve for less important memories
4. **Agent State**: Third memory level for AI personality/mood state
5. **Voice Input**: Speech-to-text for chat input
6. **Mobile App**: React Native or PWA version
7. **Memory Export/Import**: Full data portability
8. **Multi-Companion**: Support for multiple AI companions per user

---

## File Structure

```
pensieve/
├── src/
│   ├── App.tsx                 # Root component with routing
│   ├── main.tsx                # Entry point
│   ├── index.css               # Global styles
│   ├── components/
│   │   ├── chat/               # Chat-related components
│   │   ├── settings/           # Settings components
│   │   └── ui/                 # shadcn/ui components
│   ├── contexts/
│   │   ├── AuthContext.tsx     # Authentication state
│   │   └── LanguageContext.tsx # i18n state
│   ├── hooks/
│   │   ├── useMemoriesV2.ts    # Memory operations hook
│   │   └── useChatHistory.ts   # Conversation management
│   ├── i18n/
│   │   └── translations.ts     # All translation strings
│   ├── integrations/
│   │   └── supabase/
│   │       ├── client.ts       # Supabase client instance
│   │       └── types.ts        # Auto-generated DB types
│   ├── lib/
│   │   └── utils.ts            # Utility functions (cn, etc.)
│   └── pages/
│       ├── Auth.tsx
│       ├── Onboarding.tsx
│       ├── Chat.tsx
│       ├── MemoryGraph.tsx
│       ├── Settings.tsx
│       └── NotFound.tsx
├── supabase/
│   ├── config.toml             # Supabase project config
│   ├── functions/              # Edge functions (Deno)
│   │   ├── chat-v2/
│   │   ├── memory-extract-v2/
│   │   ├── query-memories-v2/
│   │   ├── generate-summary/
│   │   ├── consolidate-memories/
│   │   ├── promote-session-memories/
│   │   ├── generate-pet-avatar/
│   │   ├── delete-memory/
│   │   └── sync-interests/
│   └── migrations/             # SQL migrations
├── docs/
│   └── MEM0_ENHANCED_MEMORY.md # Memory architecture docs
├── package.json
├── vite.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

---

## References

- [Mem0 Paper](https://arxiv.org/abs/2504.19413) - Memory architecture inspiration
- [Supabase Documentation](https://supabase.com/docs)
- [Google Gemini API](https://ai.google.dev/docs)
- [shadcn/ui](https://ui.shadcn.com/)
- [pgvector](https://github.com/pgvector/pgvector)
