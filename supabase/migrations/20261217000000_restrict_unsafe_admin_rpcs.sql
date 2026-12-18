-- These legacy SECURITY DEFINER functions do not authorize their callers.
-- Keep them available to the service role only until they are replaced with
-- explicitly authorized implementations. Existing sessions remain intact.
DO $$
DECLARE
    signature text;
    target regprocedure;
BEGIN
    FOREACH signature IN ARRAY ARRAY[
        'public.admin_update_user_email(uuid,text)',
        'public.admin_update_user_password(uuid,text)',
        'public.admin_get_user_login_data()',
        'public.update_subscription_by_email(text,text,integer)',
        'public.update_subscription_by_email(text,text,integer,text)',
        'public.admin_get_user_stats()',
        'public.get_admin_analytics_overview()',
        'public.create_monthly_snapshot(date)',
        'public.cleanup_old_security_events()',
        'public.claim_referral_reward(uuid)'
    ] LOOP
        target := to_regprocedure(signature);
        IF target IS NOT NULL THEN
            EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', target);
        END IF;
    END LOOP;
END $$;

-- A permissive SELECT policy overrides the more restrictive profile policies.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;

-- Rewards belong to individual users, not every signed-in account.
DROP POLICY IF EXISTS "Authenticated can view referral rewards" ON public.referral_rewards;
DROP POLICY IF EXISTS "Users can view own referral rewards" ON public.referral_rewards;
CREATE POLICY "Users can view own referral rewards" ON public.referral_rewards
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Row policies alone do not prevent users from setting their own admin flag.
-- Allow client writes only to ordinary profile fields; privileged functions
-- and the service role retain their separate database-owner privileges.
REVOKE INSERT, UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT INSERT (id, email, full_name, currency, savings_goal, occupation,
    has_seen_tutorial, avatar_url, has_seen_onboarding, country, tax_name,
    tax_rate, tax_id_label, timezone) ON public.profiles TO authenticated;
GRANT UPDATE (email, full_name, currency, savings_goal, occupation,
    has_seen_tutorial, avatar_url, last_login, last_seen, has_seen_onboarding,
    country, tax_name, tax_rate, tax_id_label, timezone, updated_at,
    ref_code, whatsapp_phone, whatsapp_linked_at)
    ON public.profiles TO authenticated;

-- Older Android clients include these fields unchanged when editing a profile.
-- Allow that payload while preventing direct changes to protected values.
CREATE OR REPLACE FUNCTION public.guard_profile_linked_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF current_user IN ('anon', 'authenticated') AND (
        NEW.ref_code IS DISTINCT FROM OLD.ref_code OR
        NEW.whatsapp_phone IS DISTINCT FROM OLD.whatsapp_phone OR
        NEW.whatsapp_linked_at IS DISTINCT FROM OLD.whatsapp_linked_at
    ) THEN
        RAISE EXCEPTION 'Los campos de referidos y WhatsApp no se pueden modificar directamente';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_profile_linked_fields ON public.profiles;
CREATE TRIGGER guard_profile_linked_fields BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_linked_fields();
