-- Migration: 20260624000000_trial_period_30_days.sql
-- Goal: Set default free trial period to 30 days for new registered users.

-- 1. Clean up legacy auth trigger if present to prevent primary key conflicts in profiles
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. Update/create handle_new_user_tier trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user_tier()
RETURNS TRIGGER AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  -- Extract full_name from raw_user_meta_data safely
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

  -- Create or update profile with 30-day trial (is_premium = true, plan_type = 'free', subscription_end_date = 30 days)
  INSERT INTO public.profiles (id, email, full_name, is_premium, plan_type, subscription_end_date, tier)
  VALUES (
    NEW.id, 
    NEW.email, 
    v_full_name,
    true, 
    'free', 
    NOW() + INTERVAL '30 days',
    'free'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = NEW.email,
      full_name = COALESCE(v_full_name, profiles.full_name),
      is_premium = true,
      plan_type = 'free',
      subscription_end_date = NOW() + INTERVAL '30 days';
  
  -- Create or update free subscription with 30-day trial in user_subscriptions
  INSERT INTO public.user_subscriptions (user_id, tier, status, trial_ends_at, current_period_start)
  VALUES (
    NEW.id, 
    'free', 
    'trial',
    NOW() + INTERVAL '30 days',
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET tier = 'free',
      status = 'trial',
      trial_ends_at = NOW() + INTERVAL '30 days',
      current_period_start = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
