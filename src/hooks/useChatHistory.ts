import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/auth';
import { toast } from 'sonner';
import { Json } from '@/integrations/supabase/types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface ChatHistory {
  id: string;
  user_id: string;
  conversation_id: string | null;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export function useChatHistory() {
  const { user } = useAuth();
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch chat history for the user
  const fetchChatHistory = useCallback(async (conversationId?: string): Promise<ChatMessage[]> => {
    if (!user) return [];

    setLoading(true);
    try {
      // Use raw query to bypass type checking for chat_history table
      const baseQuery = conversationId 
        ? supabase
            .from('chat_history' as any)
            .select('messages')
            .eq('user_id', user.id)
            .eq('conversation_id', conversationId)
            .order('updated_at', { ascending: false })
            .limit(1)
        : supabase
            .from('chat_history' as any)
            .select('messages')
            .eq('user_id', user.id)
            .order('updated_at', { ascending: false })
            .limit(1);

      const { data, error } = await baseQuery as { data: any[] | null; error: any };

      if (error) throw error;

      const messages = (data?.[0]?.messages as ChatMessage[]) || [];
      setChatHistory(messages);
      return messages;
    } catch (error) {
      console.error('Error fetching chat history:', error);
      return [];
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Save chat history
  const saveChatHistory = useCallback(async (
    messages: ChatMessage[],
    conversationId?: string
  ): Promise<boolean> => {
    if (!user) return false;

    try {
      // Build the upsert data
      const upsertData = {
        user_id: user.id,
        conversation_id: conversationId || null,
        messages: messages as unknown as Json,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('chat_history' as any)
        .upsert(upsertData, {
          onConflict: 'user_id,conversation_id',
        });

      if (error) throw error;

      setChatHistory(messages);
      return true;
    } catch (error) {
      console.error('Error saving chat history:', error);
      return false;
    }
  }, [user]);

  // Clear chat history
  const clearChatHistory = useCallback(async (conversationId?: string): Promise<boolean> => {
    if (!user) return false;

    try {
      // Delete chat history directly instead of using RPC
      let deleteQuery = supabase
        .from('chat_history' as any)
        .delete()
        .eq('user_id', user.id);
      
      if (conversationId) {
        deleteQuery = deleteQuery.eq('conversation_id', conversationId);
      }

      const { error } = await deleteQuery;

      if (error) throw error;

      setChatHistory([]);
      toast.success('聊天記錄已清除');
      return true;
    } catch (error) {
      console.error('Error clearing chat history:', error);
      toast.error('無法清除聊天記錄');
      return false;
    }
  }, [user]);

  // Get recent messages for RAG context
  const getRecentMessages = useCallback((count = 10): ChatMessage[] => {
    return chatHistory.slice(-count);
  }, [chatHistory]);

  return {
    chatHistory,
    loading,
    fetchChatHistory,
    saveChatHistory,
    clearChatHistory,
    getRecentMessages,
  };
}
