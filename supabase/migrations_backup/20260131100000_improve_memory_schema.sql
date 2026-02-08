-- Migration: Improve memory schema for efficient RAG queries
-- Pensieve stores ALL user memories together - no space partitioning needed

-- ============================================
-- 1. CREATE MEMORY_EMBEDDINGS TABLE (separate from memories)
-- ============================================
-- This separation allows faster queries on memory metadata 
-- without loading heavy embedding vectors

CREATE TABLE IF NOT EXISTS public.memory_embeddings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  embedding vector(768), -- Using 768 dimensions for gemini-embedding-001 (HNSW compatible)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(memory_id) -- One embedding per memory
);

-- Enable Row Level Security
ALTER TABLE public.memory_embeddings ENABLE ROW LEVEL SECURITY;

-- Create policies for embeddings (access control through memory relationship)
CREATE POLICY "Users can view embeddings for their own memories" 
ON public.memory_embeddings 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

CREATE POLICY "Users can create embeddings for their own memories" 
ON public.memory_embeddings 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update embeddings for their own memories" 
ON public.memory_embeddings 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete embeddings for their own memories" 
ON public.memory_embeddings 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

-- Create index on memory_id for fast joins
CREATE INDEX idx_memory_embeddings_memory_id ON public.memory_embeddings(memory_id);

-- ============================================
-- 2. ADD ADDITIONAL COLUMNS TO MEMORIES TABLE
-- ============================================
-- Add more columns for better memory management
ALTER TABLE public.memories 
ADD COLUMN IF NOT EXISTS original_content TEXT,
ADD COLUMN IF NOT EXISTS summary TEXT,
ADD COLUMN IF NOT EXISTS entities TEXT[],
ADD COLUMN IF NOT EXISTS memory_timestamp TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_time_related BOOLEAN DEFAULT false;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_memories_user_active ON public.memories(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_memories_entities ON public.memories USING GIN(entities);
CREATE INDEX IF NOT EXISTS idx_memories_time_related ON public.memories(user_id, is_time_related, memory_timestamp) 
WHERE is_time_related = true;
CREATE INDEX IF NOT EXISTS idx_memories_updated ON public.memories(user_id, updated_at DESC);

-- ============================================
-- 3. CREATE CHAT_HISTORY TABLE
-- ============================================
-- Separate table for storing chat history per user/conversation
-- Using JSONB for flexible message storage

CREATE TABLE IF NOT EXISTS public.chat_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, conversation_id)
);

-- Enable Row Level Security
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own chat history" 
ON public.chat_history 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own chat history" 
ON public.chat_history 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own chat history" 
ON public.chat_history 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own chat history" 
ON public.chat_history 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_chat_history_updated_at
BEFORE UPDATE ON public.chat_history
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_chat_history_user ON public.chat_history(user_id);
CREATE INDEX idx_chat_history_user_conversation ON public.chat_history(user_id, conversation_id);
CREATE INDEX idx_chat_history_updated_at ON public.chat_history(updated_at DESC);

-- ============================================
-- 4. CREATE OPTIMIZED QUERY FUNCTIONS
-- ============================================

-- Optimized match_memories function for RAG queries
-- This function joins memories with embeddings for efficient similarity search
CREATE OR REPLACE FUNCTION public.match_memories_optimized(
  query_embedding vector(768),
  match_threshold float,
  match_count int,
  filter_user_id uuid
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  content text,
  original_content text,
  summary text,
  entity_type text,
  entity_name text,
  entities text[],
  memory_timestamp timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  is_time_related boolean,
  similarity float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.user_id,
    m.content,
    m.original_content,
    m.summary,
    m.entity_type,
    m.entity_name,
    m.entities,
    m.memory_timestamp,
    m.created_at,
    m.updated_at,
    m.is_time_related,
    1 - (e.embedding <=> query_embedding) AS similarity
  FROM memories m
  JOIN memory_embeddings e ON m.id = e.memory_id
  WHERE m.user_id = filter_user_id
    AND m.is_active = true
    AND 1 - (e.embedding <=> query_embedding) > match_threshold
  ORDER BY e.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Function to get time-filtered memory IDs for temporal queries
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

-- Function to perform subset matching on pre-filtered memory IDs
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
  -- If no memory IDs provided, return empty result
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

-- Function to delete a specific memory with permission checks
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
  -- Get the memory
  SELECT id, user_id INTO memory_record
  FROM memories
  WHERE id = memory_id_param;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Check if user owns the memory
  IF memory_record.user_id != requesting_user_id THEN
    RETURN false;
  END IF;
  
  -- Delete associated embeddings first (they will cascade, but being explicit)
  DELETE FROM memory_embeddings WHERE memory_id = memory_id_param;
  -- Delete memory relationships
  DELETE FROM memory_relationships WHERE source_memory_id = memory_id_param OR target_memory_id = memory_id_param;
  -- Delete the memory
  DELETE FROM memories WHERE id = memory_id_param;
  
  RETURN true;
END;
$$;

-- Function to clear all memories for a user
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
  -- Get count before deletion
  SELECT COUNT(*) INTO deleted_count
  FROM memories
  WHERE user_id = requesting_user_id;
  
  -- Delete all memories for the user (embeddings and relationships will cascade)
  DELETE FROM memories WHERE user_id = requesting_user_id;
  
  RETURN deleted_count;
END;
$$;

-- Function to clear chat history for a user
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
    -- Clear specific conversation
    UPDATE chat_history 
    SET messages = '[]'::jsonb, updated_at = now()
    WHERE user_id = user_id_param AND conversation_id = conversation_id_param;
  ELSE
    -- Clear all for user
    UPDATE chat_history 
    SET messages = '[]'::jsonb, updated_at = now()
    WHERE user_id = user_id_param;
  END IF;
  
  RETURN true;
END;
$$;

-- Function to get recent chat history for RAG context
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
