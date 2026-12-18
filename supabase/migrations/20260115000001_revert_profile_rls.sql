-- ==========================================================
-- REVERT: Drop "Joint account members can view each other" Policy
-- Reason: The previous policy likely caused infinite recursion with account_members RLS,
-- causing all profile fetches to fail (returning null/error).
-- ==========================================================

DROP POLICY IF EXISTS "Joint account members can view each other" ON profiles;

-- Note: We will implement the premium check using a SECURITY DEFINER function
-- in the next step, which avoids RLS recursion loops safely.
