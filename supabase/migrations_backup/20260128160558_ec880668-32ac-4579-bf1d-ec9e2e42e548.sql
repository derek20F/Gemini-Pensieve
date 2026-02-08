-- Drop existing ivfflat index if any
DROP INDEX IF EXISTS memories_embedding_idx;

-- Update the embedding column to use 768 dimensions (HNSW compatible)
-- gemini-embedding-001 supports outputDimensionality parameter to reduce to 768
ALTER TABLE public.memories 
ALTER COLUMN embedding TYPE vector(768);

-- Create HNSW index for fast approximate nearest neighbor search
CREATE INDEX IF NOT EXISTS memories_embedding_idx 
ON public.memories 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Update the search function to use 768 dimensions
CREATE OR REPLACE FUNCTION public.search_similar_memories(
  query_embedding vector(768),
  user_id_param uuid,
  match_threshold double precision DEFAULT 0.7,
  match_count integer DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  content text,
  entity_type text,
  entity_name text,
  similarity double precision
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