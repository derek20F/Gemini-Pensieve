
-- Create optimized match function for Edge Functions to query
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
