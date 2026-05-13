-- Add activity column to contracts table
ALTER TABLE public.contracts
ADD COLUMN IF NOT EXISTS activity text;
