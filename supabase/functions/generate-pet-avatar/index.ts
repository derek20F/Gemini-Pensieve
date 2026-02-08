import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { GoogleGenAI } from "https://esm.sh/@google/genai@1.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { appearance, name, gender } = await req.json();

    const GOOGLE_API_KEY = Deno.env.get("GOOGLE_API_KEY");
    if (!GOOGLE_API_KEY) {
      throw new Error("GOOGLE_API_KEY is not configured");
    }

    // Initialize the GenAI SDK
    const ai = new GoogleGenAI({ apiKey: GOOGLE_API_KEY });

    // Build a detailed prompt for generating a cute 2D pet avatar
    const genderStyle = gender === "male" ? "masculine" : gender === "female" ? "feminine" : "neutral androgynous";
    
    const prompt = `Create a cute 2D anime-style pet companion avatar for a chat app. The pet should be adorable and friendly.

Character description: ${appearance || "A cute fluffy animal companion"}
Name: ${name || "Pet"}
Style: ${genderStyle} appearance

Requirements:
- Cute kawaii 2D illustration style
- Soft pastel colors
- Friendly and warm expression
- Simple clean design suitable for a chat avatar
- Head and upper body portrait view
- Circular composition that works well as a profile picture
- No text or watermarks
- High quality, detailed but not overly complex`;

    console.log("Generating pet avatar with prompt:", prompt);

    // Use a supported Gemini 3 image model (the previous gemini-2.0-flash-exp is deprecated)
    const MODEL = "gemini-3-pro-image-preview";

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseModalities: ["IMAGE", "TEXT"],
      },
    });

    // Extract the image from the response
    const parts = response.candidates?.[0]?.content?.parts;
    let imageBase64 = null;

    if (parts) {
      for (const part of parts) {
        if (part.inlineData) {
          const mimeType = part.inlineData.mimeType || "image/png";
          imageBase64 = `data:${mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }
    }
    
    if (!imageBase64) {
      console.error("No image in response:", JSON.stringify(response));
      throw new Error("No image generated");
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        avatar_base64: imageBase64 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("generate-pet-avatar error:", error);
    
    // Handle rate limiting
    if (error instanceof Error && error.message.includes("429")) {
      return new Response(
        JSON.stringify({ success: false, error: "Rate limit exceeded, please try again later." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
