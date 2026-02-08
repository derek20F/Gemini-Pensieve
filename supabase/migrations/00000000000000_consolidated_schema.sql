-- =====================================================
-- Pensieve Consolidated Schema (768 dimensions for HNSW compatibility)
-- gemini-embedding-001 with outputDimensionality: 768
-- Run this on a fresh Supabase database
-- =====================================================

-- ============================================
-- 0. EXTENSIONS
-- ============================================
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================
-- 1. HELPER FUNCTIONS
-- ============================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================
-- 2. CORE TABLES
-- ============================================

-- Profiles table for user information
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  interests TEXT[],
  background TEXT,
  language TEXT DEFAULT 'en',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

COMMENT ON COLUMN public.profiles.language IS 'User interface language preference (ISO 639-1 code)';

-- AI companions table
CREATE TABLE public.ai_companions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  name TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('male', 'female', 'neutral')),
  mbti TEXT,
  proactivity_level INTEGER CHECK (proactivity_level BETWEEN 1 AND 5) DEFAULT 3,
  avatar_base64 TEXT,
  avatar_seed TEXT,
  animation_base64 TEXT,
  system_prompt TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Conversations table
CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT DEFAULT '新對話',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Messages table
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  role TEXT CHECK (role IN ('user', 'assistant', 'system')) NOT NULL,
  content TEXT NOT NULL,
  emotion TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Memories table with vector embeddings (768 dims for HNSW)
CREATE TABLE public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768),
  entity_type TEXT CHECK (entity_type IN ('person', 'place', 'event', 'preference', 'fact', 'temporal')) NOT NULL,
  entity_name TEXT,
  original_content TEXT,
  summary TEXT,
  entities TEXT[],
  memory_timestamp TIMESTAMP WITH TIME ZONE,
  is_time_related BOOLEAN DEFAULT false,
  mention_count INTEGER DEFAULT 1,
  version INTEGER DEFAULT 1,
  superseded_by UUID REFERENCES public.memories(id),
  is_active BOOLEAN DEFAULT true,
  source_message_id UUID REFERENCES public.messages(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Memory relationships table (graph edges between memories)
CREATE TABLE public.memory_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_memory_id UUID REFERENCES public.memories(id) ON DELETE CASCADE NOT NULL,
  target_memory_id UUID REFERENCES public.memories(id) ON DELETE CASCADE NOT NULL,
  relationship_type TEXT CHECK (relationship_type IN ('relates_to', 'contradicts', 'supports', 'temporal_sequence', 'supersedes')) NOT NULL,
  weight FLOAT DEFAULT 1.0,
  metadata JSONB DEFAULT '{}'::jsonb,
  is_valid BOOLEAN DEFAULT true,
  invalidated_at TIMESTAMP WITH TIME ZONE,
  invalidated_by UUID REFERENCES public.memories(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(source_memory_id, target_memory_id, relationship_type)
);

-- Memory embeddings table (separated for efficiency)
CREATE TABLE public.memory_embeddings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  embedding vector(768) NOT NULL,
  model_version TEXT DEFAULT 'gemini-embedding-001-768',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(memory_id)
);

-- Chat history table (JSONB storage)
CREATE TABLE public.chat_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, conversation_id)
);

-- Conversation summaries table
CREATE TABLE public.conversation_summaries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  summary_embedding vector(768),
  message_count INTEGER NOT NULL DEFAULT 0,
  last_message_id UUID,
  token_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(conversation_id)
);

-- Session memories table (multi-level memory)
CREATE TABLE public.session_memories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  entity_type TEXT,
  entity_name TEXT,
  importance_score FLOAT DEFAULT 0.5,
  access_count INTEGER DEFAULT 0,
  last_accessed_at TIMESTAMP WITH TIME ZONE,
  promoted_to_memory_id UUID REFERENCES public.memories(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Memory consolidations tracking table
CREATE TABLE public.memory_consolidations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consolidated_memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  source_memory_ids UUID[] NOT NULL,
  consolidation_type TEXT NOT NULL,
  original_token_count INTEGER,
  consolidated_token_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Memory entities table (graph nodes)
CREATE TABLE public.memory_entities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  description TEXT,
  embedding vector(768),
  metadata JSONB DEFAULT '{}'::jsonb,
  mention_count INTEGER DEFAULT 1,
  last_mentioned_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, name, entity_type)
);

-- Entity relationships table (graph edges between entities)
CREATE TABLE public.entity_relationships (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_entity_id UUID NOT NULL REFERENCES public.memory_entities(id) ON DELETE CASCADE,
  target_entity_id UUID NOT NULL REFERENCES public.memory_entities(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL,
  relationship_text TEXT,
  embedding vector(768),
  confidence FLOAT DEFAULT 1.0,
  source_memory_id UUID REFERENCES public.memories(id),
  is_valid BOOLEAN DEFAULT true,
  invalidated_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- User memory stats table (for partition tracking)
CREATE TABLE public.user_memory_stats (
  user_id UUID NOT NULL PRIMARY KEY,
  memory_count INTEGER NOT NULL DEFAULT 0,
  is_partitioned BOOLEAN NOT NULL DEFAULT false,
  partition_created_at TIMESTAMP WITH TIME ZONE,
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- ============================================
-- 3. INDEXES
-- ============================================

-- Memories indexes
CREATE INDEX idx_memories_user_active ON public.memories(user_id, is_active);
CREATE INDEX idx_memories_entities ON public.memories USING GIN(entities);
CREATE INDEX idx_memories_time_related ON public.memories(user_id, is_time_related, memory_timestamp) WHERE is_time_related = true;
CREATE INDEX idx_memories_updated ON public.memories(user_id, updated_at DESC);

-- HNSW index for memories embeddings (768 dims)
CREATE INDEX memories_embedding_idx ON public.memories 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Memory embeddings indexes
CREATE INDEX memory_embeddings_embedding_idx ON public.memory_embeddings 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
CREATE INDEX idx_memory_embeddings_memory_id ON public.memory_embeddings(memory_id);

-- Memory relationships indexes
CREATE INDEX idx_memory_relationships_source ON public.memory_relationships(source_memory_id) WHERE is_valid = true;
CREATE INDEX idx_memory_relationships_target ON public.memory_relationships(target_memory_id) WHERE is_valid = true;
CREATE INDEX idx_memory_relationships_type ON public.memory_relationships(relationship_type);

-- Chat history indexes
CREATE INDEX idx_chat_history_user ON public.chat_history(user_id);
CREATE INDEX idx_chat_history_user_conversation ON public.chat_history(user_id, conversation_id);
CREATE INDEX idx_chat_history_updated_at ON public.chat_history(updated_at DESC);

-- Conversation summaries indexes
CREATE INDEX idx_conversation_summaries_user ON public.conversation_summaries(user_id);
CREATE INDEX idx_conversation_summaries_conversation ON public.conversation_summaries(conversation_id);

-- Session memories indexes
CREATE INDEX idx_session_memories_user ON public.session_memories(user_id, is_active);
CREATE INDEX idx_session_memories_conversation ON public.session_memories(conversation_id);
CREATE INDEX idx_session_memories_importance ON public.session_memories(user_id, importance_score DESC);
CREATE INDEX idx_session_memories_expires ON public.session_memories(expires_at) WHERE expires_at IS NOT NULL;

-- Memory consolidations indexes
CREATE INDEX idx_memory_consolidations_user ON public.memory_consolidations(user_id);
CREATE INDEX idx_memory_consolidations_memory ON public.memory_consolidations(consolidated_memory_id);

-- Memory entities indexes
CREATE INDEX idx_memory_entities_user ON public.memory_entities(user_id);
CREATE INDEX idx_memory_entities_name ON public.memory_entities(user_id, name);
CREATE INDEX idx_memory_entities_type ON public.memory_entities(user_id, entity_type);

-- Entity relationships indexes
CREATE INDEX idx_entity_relationships_source ON public.entity_relationships(source_entity_id) WHERE is_valid = true;
CREATE INDEX idx_entity_relationships_target ON public.entity_relationships(target_entity_id) WHERE is_valid = true;
CREATE INDEX idx_entity_relationships_user ON public.entity_relationships(user_id);

-- ============================================
-- 4. ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_companions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_consolidations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_memory_stats ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- AI companions policies
CREATE POLICY "Users can view own companion" ON public.ai_companions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own companion" ON public.ai_companions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own companion" ON public.ai_companions FOR UPDATE USING (auth.uid() = user_id);

-- Conversations policies
CREATE POLICY "Users can view own conversations" ON public.conversations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own conversations" ON public.conversations FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own conversations" ON public.conversations FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own conversations" ON public.conversations FOR DELETE USING (auth.uid() = user_id);

-- Messages policies
CREATE POLICY "Users can view own messages" ON public.messages FOR SELECT 
  USING (EXISTS (SELECT 1 FROM public.conversations WHERE id = messages.conversation_id AND user_id = auth.uid()));
CREATE POLICY "Users can insert own messages" ON public.messages FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM public.conversations WHERE id = messages.conversation_id AND user_id = auth.uid()));

-- Memories policies
CREATE POLICY "Users can view own memories" ON public.memories FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own memories" ON public.memories FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own memories" ON public.memories FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own memories" ON public.memories FOR DELETE USING (auth.uid() = user_id);

-- Memory relationships policies
CREATE POLICY "Users can view own memory relationships" ON public.memory_relationships FOR SELECT 
  USING (EXISTS (SELECT 1 FROM public.memories WHERE id = memory_relationships.source_memory_id AND user_id = auth.uid()));
CREATE POLICY "Users can insert own memory relationships" ON public.memory_relationships FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM public.memories WHERE id = memory_relationships.source_memory_id AND user_id = auth.uid()));
CREATE POLICY "Users can delete own memory relationships" ON public.memory_relationships FOR DELETE 
  USING (EXISTS (SELECT 1 FROM public.memories WHERE id = memory_relationships.source_memory_id AND user_id = auth.uid()));

-- Memory embeddings policies
CREATE POLICY "Users can view own memory embeddings" ON public.memory_embeddings FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.memories WHERE memories.id = memory_embeddings.memory_id AND memories.user_id = auth.uid()));
CREATE POLICY "Users can insert own memory embeddings" ON public.memory_embeddings FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.memories WHERE memories.id = memory_embeddings.memory_id AND memories.user_id = auth.uid()));
CREATE POLICY "Users can update own memory embeddings" ON public.memory_embeddings FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.memories WHERE memories.id = memory_embeddings.memory_id AND memories.user_id = auth.uid()));
CREATE POLICY "Users can delete own memory embeddings" ON public.memory_embeddings FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.memories WHERE memories.id = memory_embeddings.memory_id AND memories.user_id = auth.uid()));

-- Chat history policies
CREATE POLICY "Users can view their own chat history" ON public.chat_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own chat history" ON public.chat_history FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own chat history" ON public.chat_history FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own chat history" ON public.chat_history FOR DELETE USING (auth.uid() = user_id);

-- Conversation summaries policies
CREATE POLICY "Users can view their own summaries" ON public.conversation_summaries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own summaries" ON public.conversation_summaries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own summaries" ON public.conversation_summaries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own summaries" ON public.conversation_summaries FOR DELETE USING (auth.uid() = user_id);

-- Session memories policies
CREATE POLICY "Users can view their own session memories" ON public.session_memories FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own session memories" ON public.session_memories FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own session memories" ON public.session_memories FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own session memories" ON public.session_memories FOR DELETE USING (auth.uid() = user_id);

-- Memory consolidations policies
CREATE POLICY "Users can view their own consolidations" ON public.memory_consolidations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create consolidations" ON public.memory_consolidations FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Memory entities policies
CREATE POLICY "Users can view their own entities" ON public.memory_entities FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own entities" ON public.memory_entities FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own entities" ON public.memory_entities FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own entities" ON public.memory_entities FOR DELETE USING (auth.uid() = user_id);

-- Entity relationships policies
CREATE POLICY "Users can view their own entity relationships" ON public.entity_relationships FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own entity relationships" ON public.entity_relationships FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own entity relationships" ON public.entity_relationships FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own entity relationships" ON public.entity_relationships FOR DELETE USING (auth.uid() = user_id);

-- User memory stats policies
CREATE POLICY "Users can view own stats" ON public.user_memory_stats FOR SELECT USING (auth.uid() = user_id);

-- ============================================
-- 5. TRIGGERS
-- ============================================

-- Updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ai_companions_updated_at BEFORE UPDATE ON public.ai_companions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_memories_updated_at BEFORE UPDATE ON public.memories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_chat_history_updated_at BEFORE UPDATE ON public.chat_history FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_conversation_summaries_updated_at BEFORE UPDATE ON public.conversation_summaries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_memory_entities_updated_at BEFORE UPDATE ON public.memory_entities FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_entity_relationships_updated_at BEFORE UPDATE ON public.entity_relationships FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Memory count tracking trigger
CREATE OR REPLACE FUNCTION public.update_user_memory_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.user_memory_stats (user_id, memory_count, last_updated)
    VALUES (NEW.user_id, 1, now())
    ON CONFLICT (user_id) 
    DO UPDATE SET 
      memory_count = user_memory_stats.memory_count + 1,
      last_updated = now();
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.user_memory_stats 
    SET memory_count = GREATEST(0, memory_count - 1),
        last_updated = now()
    WHERE user_id = OLD.user_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER track_memory_count
AFTER INSERT OR DELETE ON public.memories
FOR EACH ROW
EXECUTE FUNCTION public.update_user_memory_stats();

-- ============================================
-- 6. FUNCTIONS
-- ============================================

-- Basic memory similarity search
CREATE OR REPLACE FUNCTION public.search_similar_memories(
  query_embedding vector(768),
  user_id_param UUID,
  match_threshold DOUBLE PRECISION DEFAULT 0.7,
  match_count INTEGER DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  entity_type TEXT,
  entity_name TEXT,
  similarity DOUBLE PRECISION
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.content,
    m.entity_type,
    m.entity_name,
    1 - (m.embedding <=> query_embedding) AS similarity
  FROM public.memories m
  WHERE m.user_id = user_id_param
    AND m.is_active = true
    AND m.embedding IS NOT NULL
    AND 1 - (m.embedding <=> query_embedding) > match_threshold
  ORDER BY m.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Optimized memory search with embeddings table
CREATE OR REPLACE FUNCTION public.match_memories_optimized(
  query_embedding vector(768),
  match_threshold DOUBLE PRECISION DEFAULT 0.7,
  match_count INTEGER DEFAULT 10,
  filter_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  entity_type TEXT,
  entity_name TEXT,
  similarity DOUBLE PRECISION
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.content,
    m.entity_type,
    m.entity_name,
    1 - (me.embedding <=> query_embedding) AS similarity
  FROM public.memories m
  INNER JOIN public.memory_embeddings me ON m.id = me.memory_id
  WHERE m.is_active = true
    AND (filter_user_id IS NULL OR m.user_id = filter_user_id)
    AND 1 - (me.embedding <=> query_embedding) > match_threshold
  ORDER BY me.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Optimized search with full memory details
CREATE OR REPLACE FUNCTION public.search_memories_optimized(
  query_embedding vector(768),
  user_id_param UUID,
  match_threshold DOUBLE PRECISION DEFAULT 0.7,
  match_count INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  entity_type TEXT,
  entity_name TEXT,
  similarity DOUBLE PRECISION,
  mention_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.content,
    m.entity_type,
    m.entity_name,
    1 - (me.embedding <=> query_embedding) AS similarity,
    m.mention_count,
    m.created_at
  FROM public.memories m
  INNER JOIN public.memory_embeddings me ON m.id = me.memory_id
  WHERE m.user_id = user_id_param
    AND m.is_active = true
    AND 1 - (me.embedding <=> query_embedding) > match_threshold
  ORDER BY me.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Time-filtered memory IDs
CREATE OR REPLACE FUNCTION public.get_time_filtered_memory_ids(
  filter_user_id uuid,
  start_date timestamp with time zone,
  end_date timestamp with time zone
)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  memory_ids uuid[];
BEGIN
  SELECT array_agg(m.id) INTO memory_ids
  FROM memories m
  WHERE 
    m.user_id = filter_user_id
    AND m.is_active = true
    AND m.is_time_related = true
    AND m.memory_timestamp >= start_date
    AND m.memory_timestamp <= end_date;
  
  RETURN COALESCE(memory_ids, ARRAY[]::uuid[]);
END;
$$;

-- Match memories in subset
CREATE OR REPLACE FUNCTION public.match_memories_subset(
  query_embedding vector(768), 
  memory_ids uuid[], 
  match_threshold double precision, 
  match_count integer
)
RETURNS TABLE(
  id uuid, 
  user_id uuid, 
  content text,
  original_content text, 
  summary text, 
  entities text[], 
  memory_timestamp timestamp with time zone, 
  created_at timestamp with time zone, 
  updated_at timestamp with time zone, 
  similarity double precision,
  is_time_related boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF memory_ids IS NULL OR array_length(memory_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT 
    m.id,
    m.user_id,
    m.content,
    m.original_content,
    m.summary,
    m.entities,
    m.memory_timestamp,
    m.created_at,
    m.updated_at,
    1 - (e.embedding <=> query_embedding) AS similarity,
    m.is_time_related
  FROM memories m
  JOIN memory_embeddings e ON m.id = e.memory_id
  WHERE 
    m.id = ANY(memory_ids)
    AND m.is_active = true
    AND 1 - (e.embedding <=> query_embedding) > match_threshold
  ORDER BY e.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Entity-centric memories (Mem0g style)
CREATE OR REPLACE FUNCTION public.get_entity_centric_memories(
  query_embedding vector(768),
  filter_user_id uuid,
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 10
)
RETURNS TABLE (
  memory_id uuid,
  content text,
  entity_name text,
  entity_type text,
  relationship_type text,
  related_entity_name text,
  similarity float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  WITH matched_entities AS (
    SELECT 
      e.id,
      e.name,
      e.entity_type,
      1 - (e.embedding <=> query_embedding) AS entity_similarity
    FROM memory_entities e
    WHERE e.user_id = filter_user_id
      AND e.embedding IS NOT NULL
      AND 1 - (e.embedding <=> query_embedding) > match_threshold
    ORDER BY e.embedding <=> query_embedding
    LIMIT match_count
  ),
  related_memories AS (
    SELECT DISTINCT
      m.id AS memory_id,
      m.content,
      m.entity_name,
      m.entity_type,
      NULL::text AS relationship_type,
      NULL::text AS related_entity_name,
      me.entity_similarity AS similarity
    FROM matched_entities me
    JOIN memories m ON m.entity_name = me.name AND m.user_id = filter_user_id
    WHERE m.is_active = true
    
    UNION
    
    SELECT DISTINCT
      m.id AS memory_id,
      m.content,
      m.entity_name,
      m.entity_type,
      er.relationship_type,
      te.name AS related_entity_name,
      me.entity_similarity AS similarity
    FROM matched_entities me
    JOIN entity_relationships er ON (er.source_entity_id = me.id OR er.target_entity_id = me.id)
      AND er.is_valid = true
      AND er.user_id = filter_user_id
    JOIN memory_entities te ON te.id = CASE 
      WHEN er.source_entity_id = me.id THEN er.target_entity_id 
      ELSE er.source_entity_id 
    END
    JOIN memories m ON m.id = er.source_memory_id AND m.is_active = true
  )
  SELECT * FROM related_memories
  ORDER BY similarity DESC
  LIMIT match_count;
END;
$$;

-- Semantic triplet retrieval (Mem0g style)
CREATE OR REPLACE FUNCTION public.match_semantic_triplets(
  query_embedding vector(768),
  filter_user_id uuid,
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 10
)
RETURNS TABLE (
  relationship_id uuid,
  source_entity text,
  relationship_type text,
  target_entity text,
  relationship_text text,
  source_memory_id uuid,
  similarity float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    er.id AS relationship_id,
    se.name AS source_entity,
    er.relationship_type,
    te.name AS target_entity,
    er.relationship_text,
    er.source_memory_id,
    1 - (er.embedding <=> query_embedding) AS similarity
  FROM entity_relationships er
  JOIN memory_entities se ON se.id = er.source_entity_id
  JOIN memory_entities te ON te.id = er.target_entity_id
  WHERE er.user_id = filter_user_id
    AND er.is_valid = true
    AND er.embedding IS NOT NULL
    AND 1 - (er.embedding <=> query_embedding) > match_threshold
  ORDER BY er.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Dual retrieval (vector + entity)
CREATE OR REPLACE FUNCTION public.dual_retrieval_memories(
  query_embedding vector(768),
  filter_user_id uuid,
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 10
)
RETURNS TABLE (
  id uuid,
  content text,
  entity_type text,
  entity_name text,
  retrieval_method text,
  similarity float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  WITH vector_matches AS (
    SELECT 
      m.id,
      m.content,
      m.entity_type,
      m.entity_name,
      'vector'::text AS retrieval_method,
      1 - (e.embedding <=> query_embedding) AS similarity
    FROM memories m
    JOIN memory_embeddings e ON m.id = e.memory_id
    WHERE m.user_id = filter_user_id
      AND m.is_active = true
      AND 1 - (e.embedding <=> query_embedding) > match_threshold
    ORDER BY e.embedding <=> query_embedding
    LIMIT match_count
  ),
  entity_matches AS (
    SELECT 
      m.id,
      m.content,
      m.entity_type,
      m.entity_name,
      'entity'::text AS retrieval_method,
      1 - (ent.embedding <=> query_embedding) AS similarity
    FROM memory_entities ent
    JOIN memories m ON m.entity_name = ent.name AND m.user_id = filter_user_id
    WHERE ent.user_id = filter_user_id
      AND m.is_active = true
      AND ent.embedding IS NOT NULL
      AND 1 - (ent.embedding <=> query_embedding) > match_threshold
    ORDER BY ent.embedding <=> query_embedding
    LIMIT match_count
  ),
  combined AS (
    SELECT * FROM vector_matches
    UNION
    SELECT * FROM entity_matches
  )
  SELECT DISTINCT ON (combined.id) 
    combined.id,
    combined.content,
    combined.entity_type,
    combined.entity_name,
    combined.retrieval_method,
    combined.similarity
  FROM combined
  ORDER BY combined.id, combined.similarity DESC
  LIMIT match_count;
END;
$$;

-- Promote session memory to long-term
CREATE OR REPLACE FUNCTION public.promote_session_memory(
  session_memory_id uuid,
  target_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  new_memory_id uuid;
  session_mem record;
BEGIN
  SELECT * INTO session_mem
  FROM session_memories
  WHERE id = session_memory_id AND user_id = target_user_id;
  
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  
  INSERT INTO memories (user_id, content, entity_type, entity_name)
  VALUES (target_user_id, session_mem.content, session_mem.entity_type, session_mem.entity_name)
  RETURNING id INTO new_memory_id;
  
  UPDATE session_memories
  SET promoted_to_memory_id = new_memory_id, is_active = false
  WHERE id = session_memory_id;
  
  RETURN new_memory_id;
END;
$$;

-- Get memories needing consolidation
CREATE OR REPLACE FUNCTION public.get_memories_for_consolidation(
  filter_user_id uuid,
  similarity_threshold float DEFAULT 0.85,
  min_cluster_size int DEFAULT 2
)
RETURNS TABLE (
  cluster_id int,
  memory_id uuid,
  content text,
  similarity_to_first float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  WITH memory_pairs AS (
    SELECT 
      m1.id AS memory1_id,
      m1.content AS memory1_content,
      m2.id AS memory2_id,
      m2.content AS memory2_content,
      1 - (e1.embedding <=> e2.embedding) AS similarity
    FROM memories m1
    JOIN memory_embeddings e1 ON m1.id = e1.memory_id
    JOIN memories m2 ON m1.user_id = m2.user_id AND m1.id < m2.id
    JOIN memory_embeddings e2 ON m2.id = e2.memory_id
    WHERE m1.user_id = filter_user_id
      AND m1.is_active = true
      AND m2.is_active = true
      AND 1 - (e1.embedding <=> e2.embedding) > similarity_threshold
  )
  SELECT 
    ROW_NUMBER() OVER ()::int AS cluster_id,
    mp.memory1_id AS memory_id,
    mp.memory1_content AS content,
    mp.similarity AS similarity_to_first
  FROM memory_pairs mp
  ORDER BY mp.similarity DESC;
END;
$$;

-- Delete memory safely
CREATE OR REPLACE FUNCTION public.delete_memory_safe(
  memory_id_param uuid,
  requesting_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  memory_record RECORD;
BEGIN
  SELECT id, user_id INTO memory_record
  FROM memories
  WHERE id = memory_id_param;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  IF memory_record.user_id != requesting_user_id THEN
    RETURN false;
  END IF;
  
  DELETE FROM memory_embeddings WHERE memory_id = memory_id_param;
  DELETE FROM memory_relationships WHERE source_memory_id = memory_id_param OR target_memory_id = memory_id_param;
  DELETE FROM memories WHERE id = memory_id_param;
  
  RETURN true;
END;
$$;

-- Clear all user memories
CREATE OR REPLACE FUNCTION public.clear_user_memories(
  requesting_user_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  deleted_count integer := 0;
BEGIN
  SELECT COUNT(*) INTO deleted_count
  FROM memories
  WHERE user_id = requesting_user_id;
  
  DELETE FROM memories WHERE user_id = requesting_user_id;
  
  RETURN deleted_count;
END;
$$;

-- Clear chat history
CREATE OR REPLACE FUNCTION public.clear_chat_history(
  user_id_param uuid,
  conversation_id_param uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF conversation_id_param IS NOT NULL THEN
    UPDATE chat_history 
    SET messages = '[]'::jsonb, updated_at = now()
    WHERE user_id = user_id_param AND conversation_id = conversation_id_param;
  ELSE
    UPDATE chat_history 
    SET messages = '[]'::jsonb, updated_at = now()
    WHERE user_id = user_id_param;
  END IF;
  
  RETURN true;
END;
$$;

-- Get recent chat context
CREATE OR REPLACE FUNCTION public.get_recent_chat_context(
  user_id_param uuid,
  conversation_id_param uuid,
  message_count integer DEFAULT 10
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  result JSONB;
BEGIN
  SELECT 
    CASE 
      WHEN jsonb_array_length(messages) <= message_count THEN messages
      ELSE (
        SELECT jsonb_agg(elem)
        FROM (
          SELECT elem
          FROM jsonb_array_elements(messages) WITH ORDINALITY arr(elem, ord)
          ORDER BY ord DESC
          LIMIT message_count
        ) sub
      )
    END INTO result
  FROM chat_history
  WHERE user_id = user_id_param 
    AND conversation_id = conversation_id_param;
  
  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;

-- Check partition eligibility
CREATE OR REPLACE FUNCTION public.check_partition_eligibility(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count INTEGER;
BEGIN
  SELECT memory_count INTO user_count
  FROM public.user_memory_stats
  WHERE user_id = target_user_id;
  
  RETURN COALESCE(user_count, 0) >= 1000;
END;
$$;

-- ============================================
-- 7. REALTIME
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
