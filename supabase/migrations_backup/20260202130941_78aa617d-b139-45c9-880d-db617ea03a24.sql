-- Add animation_base64 column to store personalized pet animation video
ALTER TABLE public.ai_companions 
ADD COLUMN IF NOT EXISTS animation_base64 TEXT;