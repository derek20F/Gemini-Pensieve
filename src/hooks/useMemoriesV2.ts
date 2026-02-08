import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/auth';
import { toast } from 'sonner';

// ============================================
// Type Definitions (Mem0-style)
// ============================================

export interface Memory {
  id: string;
  user_id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  is_active: boolean | null;
  created_at: string;
  updated_at: string;
  similarity?: number;
  retrieval_method?: string;
}

export interface SessionMemory {
  id: string;
  user_id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  importance_score: number;
  access_count: number;
  created_at: string;
}

export interface EntityRelationship {
  source_entity: string;
  relationship_type: string;
  target_entity: string;
  relationship_text: string;
  similarity: number;
}

export interface MemoryQueryResult {
  memories: Memory[];
  sessionMemories: SessionMemory[];
  entityRelationships: EntityRelationship[];
  retrievalStats: {
    vector_count: number;
    entity_count: number;
    triplet_count: number;
    session_count: number;
  };
}

export interface ConsolidationResult {
  consolidated: number;
  results: Array<{
    consolidated_id: string;
    source_ids: string[];
    type: string;
  }>;
}

// ============================================
// Hook Implementation
// ============================================

export function useMemoriesV2() {
  const { user } = useAuth();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [sessionMemories, setSessionMemories] = useState<SessionMemory[]>([]);
  const [loading, setLoading] = useState(false);

  // ============================================
  // Fetch all active memories
  // ============================================
  const fetchMemories = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('memories')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setMemories(data || []);
    } catch (error) {
      console.error('Error fetching memories:', error);
      toast.error('無法載入記憶');
    } finally {
      setLoading(false);
    }
  }, [user]);

  // ============================================
  // Fetch session memories for current conversation
  // ============================================
  const fetchSessionMemories = useCallback(async (conversationId?: string) => {
    if (!user) return;

    try {
      let query = supabase
        .from('session_memories' as any)
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('importance_score', { ascending: false });

      if (conversationId) {
        query = query.eq('conversation_id', conversationId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setSessionMemories((data as unknown as SessionMemory[]) || []);
    } catch (error) {
      console.error('Error fetching session memories:', error);
    }
  }, [user]);

  // ============================================
  // Delete a specific memory
  // ============================================
  const deleteMemory = useCallback(async (memoryId: string) => {
    if (!user) return false;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-memory`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            memory_id: memoryId,
            user_id: user.id,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to delete memory');
      }

      setMemories(prev => prev.filter(m => m.id !== memoryId));
      toast.success('記憶已刪除');
      return true;
    } catch (error) {
      console.error('Error deleting memory:', error);
      toast.error('無法刪除記憶');
      return false;
    }
  }, [user]);

  // ============================================
  // Clear all memories
  // ============================================
  const clearAllMemories = useCallback(async () => {
    if (!user) return false;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-memory`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            user_id: user.id,
            clear_all: true,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to clear memories');
      }

      setMemories([]);
      setSessionMemories([]);

      toast.success(`已清除 ${result.deleted_count} 條記憶`);
      return true;
    } catch (error) {
      console.error('Error clearing memories:', error);
      toast.error('無法清除記憶');
      return false;
    }
  }, [user]);

  // ============================================
  // Query memories with dual retrieval (Mem0-style)
  // ============================================
  const queryMemories = useCallback(async (
    query: string,
    options: {
      threshold?: number;
      count?: number;
      conversationId?: string;
      retrievalMethod?: 'vector' | 'entity' | 'triplet' | 'dual' | 'all';
      includeSessionMemories?: boolean;
      includeGraph?: boolean;
    } = {}
  ): Promise<MemoryQueryResult> => {
    if (!user || !query) {
      return {
        memories: [],
        sessionMemories: [],
        entityRelationships: [],
        retrievalStats: { vector_count: 0, entity_count: 0, triplet_count: 0, session_count: 0 },
      };
    }

    const {
      threshold = 0.5,
      count = 10,
      conversationId,
      retrievalMethod = 'dual',
      includeSessionMemories = true,
      includeGraph = true,
    } = options;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/query-memories-v2`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            query,
            user_id: user.id,
            conversation_id: conversationId,
            match_threshold: threshold,
            match_count: count,
            retrieval_method: retrievalMethod,
            include_session_memories: includeSessionMemories,
            include_graph: includeGraph,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to query memories');
      }

      return {
        memories: result.memories || [],
        sessionMemories: result.session_memories || [],
        entityRelationships: result.entity_relationships || [],
        retrievalStats: result.retrieval_stats || {
          vector_count: 0,
          entity_count: 0,
          triplet_count: 0,
          session_count: 0,
        },
      };
    } catch (error) {
      console.error('Error querying memories:', error);
      return {
        memories: [],
        sessionMemories: [],
        entityRelationships: [],
        retrievalStats: { vector_count: 0, entity_count: 0, triplet_count: 0, session_count: 0 },
      };
    }
  }, [user]);

  // ============================================
  // Consolidate memories (merge similar ones)
  // ============================================
  const consolidateMemories = useCallback(async (
    options: {
      similarityThreshold?: number;
      maxConsolidations?: number;
      dryRun?: boolean;
    } = {}
  ): Promise<ConsolidationResult | null> => {
    if (!user) return null;

    const {
      similarityThreshold = 0.8,
      maxConsolidations = 10,
      dryRun = false,
    } = options;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/consolidate-memories`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            user_id: user.id,
            similarity_threshold: similarityThreshold,
            max_consolidations: maxConsolidations,
            dry_run: dryRun,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to consolidate memories');
      }

      if (!dryRun && result.consolidated > 0) {
        toast.success(`已整合 ${result.consolidated} 組記憶`);
        await fetchMemories(); // Refresh memories
      }

      return {
        consolidated: result.consolidated,
        results: result.results || [],
      };
    } catch (error) {
      console.error('Error consolidating memories:', error);
      toast.error('記憶整合失敗');
      return null;
    }
  }, [user, fetchMemories]);

  // ============================================
  // Promote session memories to long-term
  // ============================================
  const promoteSessionMemories = useCallback(async (
    conversationId?: string
  ): Promise<number> => {
    if (!user) return 0;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/promote-session-memories`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            user_id: user.id,
            conversation_id: conversationId,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to promote session memories');
      }

      if (result.total_promoted > 0) {
        toast.success(`已將 ${result.total_promoted} 條記憶轉為長期記憶`);
        await fetchMemories();
        await fetchSessionMemories(conversationId);
      }

      return result.total_promoted;
    } catch (error) {
      console.error('Error promoting session memories:', error);
      return 0;
    }
  }, [user, fetchMemories, fetchSessionMemories]);

  // ============================================
  // Generate conversation summary
  // ============================================
  const generateSummary = useCallback(async (
    conversationId: string,
    messages: Array<{ role: string; content: string }>,
    forceUpdate = false
  ): Promise<string | null> => {
    if (!user || !conversationId) return null;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-summary`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            user_id: user.id,
            conversation_id: conversationId,
            messages,
            force_update: forceUpdate,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to generate summary');
      }

      return result.summary;
    } catch (error) {
      console.error('Error generating summary:', error);
      return null;
    }
  }, [user]);

  // ============================================
  // Get entity graph for visualization
  // ============================================
  const getEntityGraph = useCallback(async (): Promise<{
    entities: Array<{ id: string; name: string; type: string; mentionCount: number }>;
    relationships: Array<{ source: string; target: string; type: string }>;
  }> => {
    if (!user) return { entities: [], relationships: [] };

    try {
      // Fetch entities
      const { data: entities, error: entitiesError } = await supabase
        .from('memory_entities' as any)
        .select('id, name, entity_type, mention_count')
        .eq('user_id', user.id)
        .order('mention_count', { ascending: false })
        .limit(50);

      if (entitiesError) throw entitiesError;

      // Fetch relationships
      const { data: relationships, error: relsError } = await supabase
        .from('entity_relationships' as any)
        .select(`
          id,
          source_entity_id,
          target_entity_id,
          relationship_type
        `)
        .eq('user_id', user.id)
        .eq('is_valid', true)
        .limit(100);

      if (relsError) throw relsError;

      // Type the data
      type EntityData = { id: string; name: string; entity_type: string; mention_count: number };
      type RelData = { id: string; source_entity_id: string; target_entity_id: string; relationship_type: string };
      
      const typedEntities = (entities as unknown as EntityData[]) || [];
      const typedRelationships = (relationships as unknown as RelData[]) || [];

      // Map entity IDs to names
      const entityMap = new Map(typedEntities.map(e => [e.id, e]));

      return {
        entities: typedEntities.map(e => ({
          id: e.id,
          name: e.name,
          type: e.entity_type,
          mentionCount: e.mention_count,
        })),
        relationships: typedRelationships
          .filter(r => entityMap.has(r.source_entity_id) && entityMap.has(r.target_entity_id))
          .map(r => ({
            source: entityMap.get(r.source_entity_id)!.name,
            target: entityMap.get(r.target_entity_id)!.name,
            type: r.relationship_type,
          })),
      };
    } catch (error) {
      console.error('Error fetching entity graph:', error);
      return { entities: [], relationships: [] };
    }
  }, [user]);

  return {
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
    queryMemories,
    consolidateMemories,
    promoteSessionMemories,
    generateSummary,
    getEntityGraph,
  };
}
