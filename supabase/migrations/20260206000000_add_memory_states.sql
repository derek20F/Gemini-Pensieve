-- =====================================================
-- Add Memory States Migration (Mem0-style lifecycle)
-- States: active, paused, archived, deleted
-- =====================================================

-- 1. Create enum type for memory state
DO $$ BEGIN
  CREATE TYPE memory_state AS ENUM ('active', 'paused', 'archived', 'deleted');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Add state column to memories table
ALTER TABLE public.memories 
ADD COLUMN IF NOT EXISTS state memory_state DEFAULT 'active';

-- 3. Migrate existing data: convert is_active boolean to state enum
UPDATE public.memories 
SET state = CASE 
  WHEN is_active = true THEN 'active'::memory_state
  ELSE 'deleted'::memory_state
END
WHERE state IS NULL;

-- 4. Add index for state filtering
CREATE INDEX IF NOT EXISTS idx_memories_state ON public.memories(user_id, state);

-- 5. Add state change tracking columns
ALTER TABLE public.memories
ADD COLUMN IF NOT EXISTS state_changed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS state_changed_reason TEXT;

-- 6. Create function to update state with tracking
CREATE OR REPLACE FUNCTION public.update_memory_state(
  p_memory_id UUID,
  p_new_state memory_state,
  p_reason TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.memories
  SET 
    state = p_new_state,
    state_changed_at = now(),
    state_changed_reason = p_reason,
    updated_at = now()
  WHERE id = p_memory_id;
END;
$$;

-- 7. Create function to batch update states
CREATE OR REPLACE FUNCTION public.batch_update_memory_states(
  p_memory_ids UUID[],
  p_new_state memory_state,
  p_reason TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected_count INTEGER;
BEGIN
  UPDATE public.memories
  SET 
    state = p_new_state,
    state_changed_at = now(),
    state_changed_reason = p_reason,
    updated_at = now()
  WHERE id = ANY(p_memory_ids);
  
  GET DIAGNOSTICS affected_count = ROW_COUNT;
  RETURN affected_count;
END;
$$;

-- 8. Update match_memories_optimized to filter by state
-- Must DROP first because we're changing the return type (adding new columns)
DROP FUNCTION IF EXISTS public.match_memories_optimized(vector(768), FLOAT, INT, UUID);
DROP FUNCTION IF EXISTS public.match_memories_optimized(extensions.vector(768), FLOAT, INT, UUID);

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
    1 - (m.embedding <=> query_embedding) as similarity,
    m.created_at,
    m.updated_at,
    m.memory_timestamp,
    m.is_time_related,
    m.state
  FROM public.memories m
  WHERE m.user_id = filter_user_id
    AND m.state = 'active'  -- Only return active memories
    AND m.embedding IS NOT NULL
    AND 1 - (m.embedding <=> query_embedding) > match_threshold
  ORDER BY m.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- 9. Create view for active memories (backward compatibility)
CREATE OR REPLACE VIEW public.active_memories AS
SELECT *
FROM public.memories
WHERE state = 'active';

-- 10. Add session_memories state column too
DO $$ BEGIN
  ALTER TABLE public.session_memories 
  ADD COLUMN IF NOT EXISTS state memory_state DEFAULT 'active';
EXCEPTION
  WHEN others THEN null;
END $$;

-- 11. Add comment explaining the states
COMMENT ON COLUMN public.memories.state IS 'Memory lifecycle state: active (in use), paused (temporarily hidden), archived (historical), deleted (soft delete)';

-- 12. Grant permissions
GRANT EXECUTE ON FUNCTION public.update_memory_state TO authenticated;
GRANT EXECUTE ON FUNCTION public.batch_update_memory_states TO authenticated;
