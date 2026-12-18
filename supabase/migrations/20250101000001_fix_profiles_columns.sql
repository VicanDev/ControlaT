-- =====================================================
-- FIX: Add missing columns to profiles table
-- Ensures all necessary columns exist
-- =====================================================

-- 1. Add avatar_url if not exists
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 2. Add full_name if not exists
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS full_name TEXT;

-- 3. Add updated_at if not exists
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 4. Add created_at if not exists
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- 5. Update trigger for updated_at (if not exists)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Migration complete
COMMENT ON COLUMN profiles.avatar_url IS 'User avatar URL';
COMMENT ON COLUMN profiles.full_name IS 'User full name';
