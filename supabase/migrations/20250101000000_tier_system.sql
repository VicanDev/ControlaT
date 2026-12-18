-- =====================================================
-- TIER SYSTEM - DATABASE MIGRATIONS
-- Add subscription and tier support
-- =====================================================

-- 1. Add tier column to profiles
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS tier TEXT DEFAULT 'free' 
CHECK (tier IN ('free', 'premium'));

-- 2. Create user_subscriptions table
CREATE TABLE IF NOT EXISTS user_subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('free', 'premium')),
  status TEXT NOT NULL CHECK (status IN ('active', 'trial', 'canceled', 'expired')),
  trial_ends_at TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- 3. Enable RLS on user_subscriptions
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for user_subscriptions
CREATE POLICY "Users can view own subscription"
  ON user_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own subscription"
  ON user_subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own subscription"
  ON user_subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

-- 5. Function to initialize tier for new users
CREATE OR REPLACE FUNCTION handle_new_user_tier()
RETURNS TRIGGER AS $$
BEGIN
  -- Create profile with free tier
  INSERT INTO public.profiles (id, tier)
  VALUES (NEW.id, 'free');
  
  -- Create free subscription with 7-day trial
  INSERT INTO public.user_subscriptions (user_id, tier, status, trial_ends_at, current_period_start)
  VALUES (
    NEW.id, 
    'free', 
    'trial',
    NOW() + INTERVAL '7 days',
    NOW()
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Trigger for new user initialization
DROP TRIGGER IF EXISTS on_auth_user_created_tier ON auth.users;
CREATE TRIGGER on_auth_user_created_tier
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user_tier();

-- 7. Index for performance
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_id ON user_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_tier ON profiles(tier);

-- 8. Migration complete
COMMENT ON TABLE user_subscriptions IS 'Stores user subscription and tier information';
COMMENT ON COLUMN profiles.tier IS 'User tier: free or premium';
