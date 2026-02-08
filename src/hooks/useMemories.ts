import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/auth';
import { toast } from 'sonner';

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
}

export function useMemories() {
  const { user } = useAuth();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch all active memories for the user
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

  // Delete a specific memory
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

      // Remove from local state
      setMemories(prev => prev.filter(m => m.id !== memoryId));
      toast.success('記憶已刪除');
      return true;
    } catch (error) {
      console.error('Error deleting memory:', error);
      toast.error('無法刪除記憶');
      return false;
    }
  }, [user]);

  // Clear all memories for the user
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

      // Clear from local state
      setMemories([]);

      toast.success(`已清除 ${result.deleted_count} 條記憶`);
      return true;
    } catch (error) {
      console.error('Error clearing memories:', error);
      toast.error('無法清除記憶');
      return false;
    }
  }, [user]);

  // Query memories by semantic similarity using v2 dual retrieval
  const queryMemories = useCallback(async (
    query: string,
    threshold = 0.5,
    count = 10
  ): Promise<Memory[]> => {
    if (!user || !query) return [];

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
            match_threshold: threshold,
            match_count: count,
            retrieval_method: 'dual',
            include_session_memories: false,
            include_graph: false,
          }),
        }
      );

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to query memories');
      }

      return result.memories || [];
    } catch (error) {
      console.error('Error querying memories:', error);
      return [];
    }
  }, [user]);

  return {
    memories,
    loading,
    fetchMemories,
    deleteMemory,
    clearAllMemories,
    queryMemories,
  };
}
