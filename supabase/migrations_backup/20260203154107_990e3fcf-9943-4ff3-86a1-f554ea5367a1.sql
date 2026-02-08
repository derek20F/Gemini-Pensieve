-- Add language preference column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN language text DEFAULT 'en';

-- Add a comment to document the column
COMMENT ON COLUMN public.profiles.language IS 'User interface language preference (ISO 639-1 code)';