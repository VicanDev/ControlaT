-- Add Premium Fields to Profiles
-- This migration adds the is_premium flag and subscription tracking

ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS is_premium BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS subscription_end_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS plan_type TEXT DEFAULT 'free' CHECK (plan_type IN ('free', 'premium'));

-- Update existing users to FREE by default
UPDATE profiles 
SET is_premium = FALSE, 
    plan_type = 'free'
WHERE is_premium IS NULL;

-- Create index for faster premium user queries
CREATE INDEX IF NOT EXISTS idx_profiles_is_premium ON profiles(is_premium);
CREATE INDEX IF NOT EXISTS idx_profiles_subscription_end ON profiles(subscription_end_date);

-- Add comment for documentation
COMMENT ON COLUMN profiles.is_premium IS 'Whether user has active premium subscription';
COMMENT ON COLUMN profiles.subscription_end_date IS 'End date of current premium subscription';
COMMENT ON COLUMN profiles.plan_type IS 'Current plan type: free or premium';
