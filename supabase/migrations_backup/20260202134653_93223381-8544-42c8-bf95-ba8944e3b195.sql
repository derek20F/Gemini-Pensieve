
-- =====================================================
-- RAG-Optimized Storage Architecture (768 dimensions for HNSW index compatibility)
-- Note: gemini-embedding-001 supports outputDimensionality parameter to reduce to 768
-- =====================================================

-- 1. Create dedicated memory_embeddings table for efficient vector search
CREATE TABLE IF NOT EXISTS public.memory_embeddings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  embedding vector(768) NOT NULL,
  model_version TEXT DEFAULT 'text-embedding-004-768',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(memory_id)
);

-- 2. Create HNSW index for fast approximate nearest neighbor search
-- Now possible with 768 dimensions (HNSW max is 2000)
CREATE INDEX IF NOT EXISTS memory_embeddings_embedding_idx 
ON public.memory_embeddings 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- 3. Create index on memory_id for fast lookups
CREATE INDEX IF NOT EXISTS memory_embeddings_memory_id_idx 
ON public.memory_embeddings(memory_id);

-- 4. Enable RLS on memory_embeddings
ALTER TABLE public.memory_embeddings ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
CREATE POLICY "Users can view own memory embeddings"
ON public.memory_embeddings
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert own memory embeddings"
ON public.memory_embeddings
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update own memory embeddings"
ON public.memory_embeddings
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete own memory embeddings"
ON public.memory_embeddings
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.memories 
    WHERE memories.id = memory_embeddings.memory_id 
    AND memories.user_id = auth.uid()
  )
);

-- 6. Create user_memory_stats table for partition eligibility tracking
CREATE TABLE IF NOT EXISTS public.user_memory_stats (
  user_id UUID NOT NULL PRIMARY KEY,
  memory_count INTEGER NOT NULL DEFAULT 0,
  is_partitioned BOOLEAN NOT NULL DEFAULT false,
  partition_created_at TIMESTAMP WITH TIME ZONE,
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.user_memory_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stats"
ON public.user_memory_stats
FOR SELECT
USING (auth.uid() = user_id);

-- 7. Create trigger function for memory count tracking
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

-- 8. Create trigger
CREATE TRIGGER track_memory_count
AFTER INSERT OR DELETE ON public.memories
FOR EACH ROW
EXECUTE FUNCTION public.update_user_memory_stats();

-- 9. Create optimized search function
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

-- 10. Initialize user_memory_stats from existing data
INSERT INTO public.user_memory_stats (user_id, memory_count, last_updated)
SELECT user_id, COUNT(*), now()
FROM public.memories
GROUP BY user_id
ON CONFLICT (user_id) DO UPDATE SET
  memory_count = EXCLUDED.memory_count,
  last_updated = now();

-- 11. Create function to check partition eligibility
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
