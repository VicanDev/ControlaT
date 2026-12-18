-- Add internationalization columns to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'PE',
ADD COLUMN IF NOT EXISTS tax_name TEXT DEFAULT 'IGV',
ADD COLUMN IF NOT EXISTS tax_rate NUMERIC DEFAULT 0.18,
ADD COLUMN IF NOT EXISTS tax_id_label TEXT DEFAULT 'RUC';

-- Comment explaining the defaults (Peru as base)
COMMENT ON COLUMN public.profiles.country IS 'ISO Country code';
COMMENT ON COLUMN public.profiles.tax_name IS 'Name of the main tax (e.g., IGV, IVA, VAT)';
COMMENT ON COLUMN public.profiles.tax_rate IS 'Default tax rate multiplier';
COMMENT ON COLUMN public.profiles.tax_id_label IS 'How to call the Tax ID (e.g., RUC, RFC, NIT)';
