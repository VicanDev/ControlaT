BEGIN;
-- Qualification is performed by the existing SECURITY DEFINER trigger.
-- Clients must not promote referrals or forge reward claims directly.
REVOKE UPDATE ON public.referrals FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.referral_reward_claims FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Users can insert own referral reward claim" ON public.referral_reward_claims;

-- Existing permissive policies are combined with this mandatory restriction.
DROP POLICY IF EXISTS "Referral inserts must be pending and attributable" ON public.referrals;
CREATE POLICY "Referral inserts must be pending and attributable"
    ON public.referrals AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (
        status = 'pending' AND qualified_at IS NULL AND used_at IS NULL
        AND (referred_user_id IS NULL OR referred_user_id = auth.uid())
        AND (referee_id IS NULL OR referee_id = auth.uid())
        AND (referred_user_id IS NULL OR referrer_id <> referred_user_id)
    );
REVOKE INSERT ON public.referrals FROM PUBLIC, anon;
COMMIT;
