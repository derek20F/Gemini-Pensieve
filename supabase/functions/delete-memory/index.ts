import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface DeleteRequest {
  memory_id?: string;
  user_id: string;
  clear_all?: boolean;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase configuration missing");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const body: DeleteRequest = await req.json();

    const { memory_id, user_id, clear_all } = body;

    if (!user_id) {
      throw new Error("user_id is required");
    }

    // Handle single memory deletion
    if (memory_id) {
      console.log(`Deleting memory ${memory_id} for user ${user_id}`);

      // Use the safe delete function with permission checks
      const { data: success, error } = await supabase.rpc("delete_memory_safe", {
        memory_id_param: memory_id,
        requesting_user_id: user_id,
      });

      if (error) {
        console.error("Delete memory error:", error);
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: error.message 
          }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!success) {
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: "Memory not found or no permission to delete" 
          }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: "Memory deleted successfully",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle clearing all user memories
    if (clear_all) {
      console.log(`Clearing all memories for user ${user_id}`);

      // Use the clear function for user's memories
      const { data: deletedCount, error } = await supabase.rpc("clear_user_memories", {
        requesting_user_id: user_id,
      });

      if (error) {
        console.error("Clear user memories error:", error);
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: error.message 
          }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: `Cleared ${deletedCount} memories`,
          deleted_count: deletedCount,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    throw new Error("Either memory_id or clear_all flag is required");
  } catch (error) {
    console.error("Delete/clear memories error:", error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
