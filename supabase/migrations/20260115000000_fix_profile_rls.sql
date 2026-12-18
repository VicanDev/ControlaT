-- ==========================================================
-- FIX: Allow Joint Account Members to see each other's Profiles
-- Reason: To inherit Premium status, a guest must be able to read 
-- the 'is_premium' and 'subscription_end_date' of the Owner.
-- ==========================================================

-- 1. Enable RLS (just in case)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policy if it exists (to avoid conflicts)
DROP POLICY IF EXISTS "Joint account members can view each other" ON profiles;

-- 3. Create the new policy
-- This allows:
-- A. Member to see Owner's profile
-- B. Owner to see Member's profile
CREATE POLICY "Joint account members can view each other"
ON profiles FOR SELECT
USING (
  auth.uid() = id -- Can always see own profile
  OR
  EXISTS (
    SELECT 1 FROM account_members am
    WHERE 
      -- Case A: I am a member, Target is Owner
      (am.member_user_id = auth.uid() AND am.account_owner_id = id)
      OR
      -- Case B: I am owner, Target is Member
      (am.account_owner_id = auth.uid() AND am.member_user_id = id)
  )
);
