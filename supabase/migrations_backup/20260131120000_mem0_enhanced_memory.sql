-- Migration: Enhanced memory system inspired by Mem0 architecture
-- Implements: conversation summaries, session memories, graph memory, consolidation

-- ============================================
-- 1. CONVERSATION SUMMARIES TABLE
-- ============================================
-- Stores async-generated conversation summaries for efficient context retrieval
-- Similar to Mem0's asynchronous summary generation module

CREATE TABLE IF NOT EXISTS public.conversation_summaries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  summary_embedding vector(768), -- For semantic retrieval (768 dims for HNSW compatibility)
  message_count INTEGER NOT NULL DEFAULT 0, -- Number of messages summarized
  last_message_id UUID, -- Track which messages are included
  token_count INTEGER, -- Approximate token count of summary
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(conversation_id)
);

-- Enable RLS
ALTER TABLE public.conversation_summaries ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own summaries" 
ON public.conversation_summaries FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own summaries" 
ON public.conversation_summaries FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own summaries" 
ON public.conversation_summaries FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own summaries" 
ON public.conversation_summaries FOR DELETE 
USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_conversation_summaries_user ON public.conversation_summaries(user_id);
CREATE INDEX idx_conversation_summaries_conversation ON public.conversation_summaries(conversation_id);

-- Trigger for updated_at
CREATE TRIGGER update_conversation_summaries_updated_at
BEFORE UPDATE ON public.conversation_summaries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 2. SESSION MEMORIES TABLE (Multi-Level Memory)
-- ============================================
-- Short-term session-level memories that may be promoted to long-term
-- Implements Mem0's multi-level memory: User, Session, Agent state

CREATE TABLE IF NOT EXISTS public.session_memories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  entity_type TEXT,
  entity_name TEXT,
  importance_score FLOAT DEFAULT 0.5, -- 0-1 score for promotion decision
  access_count INTEGER DEFAULT 0, -- Track how often this memory is accessed
  last_accessed_at TIMESTAMP WITH TIME ZONE,
  promoted_to_memory_id UUID REFERENCES public.memories(id), -- If promoted
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE -- Session memories can expire
);

-- Enable RLS
ALTER TABLE public.session_memories ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own session memories" 
ON public.session_memories FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own session memories" 
ON public.session_memories FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own session memories" 
ON public.session_memories FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own session memories" 
ON public.session_memories FOR DELETE 
USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_session_memories_user ON public.session_memories(user_id, is_active);
CREATE INDEX idx_session_memories_conversation ON public.session_memories(conversation_id);
CREATE INDEX idx_session_memories_importance ON public.session_memories(user_id, importance_score DESC);
CREATE INDEX idx_session_memories_expires ON public.session_memories(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================
-- 3. ENHANCED MEMORY RELATIONSHIPS (Graph Memory)
-- ============================================
-- Add more graph-like capabilities similar to Mem0g's Neo4j structure

-- Add columns if they don't exist
ALTER TABLE public.memory_relationships 
ADD COLUMN IF NOT EXISTS weight FLOAT DEFAULT 1.0,
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS is_valid BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS invalidated_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS invalidated_by UUID REFERENCES public.memories(id);

-- Create index for graph traversal
CREATE INDEX IF NOT EXISTS idx_memory_relationships_source ON public.memory_relationships(source_memory_id) WHERE is_valid = true;
CREATE INDEX IF NOT EXISTS idx_memory_relationships_target ON public.memory_relationships(target_memory_id) WHERE is_valid = true;
CREATE INDEX IF NOT EXISTS idx_memory_relationships_type ON public.memory_relationships(relationship_type);

-- ============================================
-- 4. MEMORY CONSOLIDATION TRACKING
-- ============================================
-- Track memory consolidation operations (merging related memories)

CREATE TABLE IF NOT EXISTS public.memory_consolidations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consolidated_memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  source_memory_ids UUID[] NOT NULL, -- Memories that were merged
  consolidation_type TEXT NOT NULL, -- 'merge', 'summarize', 'dedupe'
  original_token_count INTEGER,
  consolidated_token_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.memory_consolidations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own consolidations" 
ON public.memory_consolidations FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create consolidations" 
ON public.memory_consolidations FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Index
CREATE INDEX idx_memory_consolidations_user ON public.memory_consolidations(user_id);
CREATE INDEX idx_memory_consolidations_memory ON public.memory_consolidations(consolidated_memory_id);

-- ============================================
-- 5. ENTITY NODES TABLE (Graph Memory Nodes)
-- ============================================
-- Explicit entity nodes for graph-based memory like Mem0g

CREATE TABLE IF NOT EXISTS public.memory_entities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  entity_type TEXT NOT NULL, -- Person, Location, Event, Concept, etc.
  description TEXT,
  embedding vector(768), -- 768 dims for HNSW compatibility
  metadata JSONB DEFAULT '{}'::jsonb,
  mention_count INTEGER DEFAULT 1,
  last_mentioned_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, name, entity_type)
);

-- Enable RLS
ALTER TABLE public.memory_entities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own entities" 
ON public.memory_entities FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own entities" 
ON public.memory_entities FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own entities" 
ON public.memory_entities FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own entities" 
ON public.memory_entities FOR DELETE 
USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_memory_entities_user ON public.memory_entities(user_id);
CREATE INDEX idx_memory_entities_name ON public.memory_entities(user_id, name);
CREATE INDEX idx_memory_entities_type ON public.memory_entities(user_id, entity_type);

-- Trigger
CREATE TRIGGER update_memory_entities_updated_at
BEFORE UPDATE ON public.memory_entities
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 6. ENTITY RELATIONSHIPS TABLE (Graph Edges)
-- ============================================
-- Relationships between entities (like Mem0g's triplets)

CREATE TABLE IF NOT EXISTS public.entity_relationships (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_entity_id UUID NOT NULL REFERENCES public.memory_entities(id) ON DELETE CASCADE,
  target_entity_id UUID NOT NULL REFERENCES public.memory_entities(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL, -- lives_in, works_at, knows, prefers, etc.
  relationship_text TEXT, -- Natural language description
  embedding vector(768), -- For semantic triplet retrieval (768 dims for HNSW compatibility)
  confidence FLOAT DEFAULT 1.0,
  source_memory_id UUID REFERENCES public.memories(id), -- Where this was extracted from
  is_valid BOOLEAN DEFAULT true,
  invalidated_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.entity_relationships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own entity relationships" 
ON public.entity_relationships FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own entity relationships" 
ON public.entity_relationships FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own entity relationships" 
ON public.entity_relationships FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own entity relationships" 
ON public.entity_relationships FOR DELETE 
USING (auth.uid() = user_id);

-- Indexes for graph traversal
CREATE INDEX idx_entity_relationships_source ON public.entity_relationships(source_entity_id) WHERE is_valid = true;
CREATE INDEX idx_entity_relationships_target ON public.entity_relationships(target_entity_id) WHERE is_valid = true;
CREATE INDEX idx_entity_relationships_user ON public.entity_relationships(user_id);

-- Trigger
CREATE TRIGGER update_entity_relationships_updated_at
BEFORE UPDATE ON public.entity_relationships
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 7. ENHANCED QUERY FUNCTIONS
-- ============================================

-- Function: Get entity-centric memories (Mem0g style)
-- Finds entities matching query, then retrieves related memories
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
    -- Get memories that mention these entities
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
    
    -- Get memories through entity relationships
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

-- Function: Semantic triplet retrieval (Mem0g style)
-- Matches query against relationship triplet embeddings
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

-- Function: Dual retrieval combining vector similarity and entity-centric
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
    -- Standard vector similarity search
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
    -- Entity-centric search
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

-- Function: Promote session memory to long-term memory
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
  -- Get the session memory
  SELECT * INTO session_mem
  FROM session_memories
  WHERE id = session_memory_id AND user_id = target_user_id;
  
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  
  -- Create long-term memory
  INSERT INTO memories (user_id, content, entity_type, entity_name)
  VALUES (target_user_id, session_mem.content, session_mem.entity_type, session_mem.entity_name)
  RETURNING id INTO new_memory_id;
  
  -- Update session memory to mark as promoted
  UPDATE session_memories
  SET promoted_to_memory_id = new_memory_id, is_active = false
  WHERE id = session_memory_id;
  
  RETURN new_memory_id;
END;
$$;

-- Function: Get memories needing consolidation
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
