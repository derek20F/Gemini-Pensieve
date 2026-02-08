-- =====================================================
-- Fix match_memories_optimized function
-- 
-- The previous migration (20260206000000_add_memory_states.sql) broke
-- match_memories_optimized by querying m.embedding directly from the
-- memories table. However, embeddings are stored in the separate
-- memory_embeddings table.
--
-- This migration fixes the function to:
-- 1. JOIN with memory_embeddings table
-- 2. Filter by state = 'active' (new feature from previous migration)
-- =====================================================

-- Drop the broken function
DROP FUNCTION IF EXISTS public.match_memories_optimized(extensions.vector(768), FLOAT, INT, UUID);
DROP FUNCTION IF EXISTS public.match_memories_optimized(vector(768), FLOAT, INT, UUID);

-- Recreate with correct JOIN to memory_embeddings
CREATE FUNCTION public.match_memories_optimized(
  query_embedding extensions.vector(768),
  match_threshold FLOAT,
  match_count INT,
  filter_user_id UUID
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  content TEXT,
  entity_type TEXT,
  entity_name TEXT,
  similarity FLOAT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  memory_timestamp TIMESTAMPTZ,
  is_time_related BOOLEAN,
  state memory_state
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.id,
    m.user_id,
    m.content,
    m.entity_type,
    m.entity_name,
    1 - (me.embedding <=> query_embedding)::FLOAT as similarity,
    m.created_at,
    m.updated_at,
    m.memory_timestamp,
    m.is_time_related,
    m.state
  FROM public.memories m
  INNER JOIN public.memory_embeddings me ON m.id = me.memory_id
  WHERE m.user_id = filter_user_id
    AND m.state = 'active'  -- Only return active memories
    AND 1 - (me.embedding <=> query_embedding) > match_threshold
  ORDER BY me.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Also update dual_retrieval_memories to use state instead of is_active
CREATE OR REPLACE FUNCTION public.dual_retrieval_memories(
  query_embedding extensions.vector(768),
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
SET search_path = public, extensions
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
      AND m.state = 'active'  -- Use state instead of is_active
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
      AND m.state = 'active'  -- Use state instead of is_active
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

-- Update search_memories_optimized to use state
CREATE OR REPLACE FUNCTION public.search_memories_optimized(
  query_embedding extensions.vector(768),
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
SET search_path = public, extensions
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
    AND m.state = 'active'  -- Use state instead of is_active
    AND 1 - (me.embedding <=> query_embedding) > match_threshold
  ORDER BY me.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Add comment explaining the fix
COMMENT ON FUNCTION public.match_memories_optimized IS 'Fixed: correctly joins memory_embeddings table and filters by state=active';
