-- Resolve codes on the server without exposing profiles to other users.
CREATE OR REPLACE FUNCTION public.register_referral(p_code text, p_channel text DEFAULT 'web')
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
    caller uuid := auth.uid();
    owner_id uuid;
    matches integer;
BEGIN
    IF caller IS NULL THEN
        RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501';
    END IF;
    IF p_code IS NULL OR length(trim(p_code)) NOT BETWEEN 1 AND 64
       OR p_channel NOT IN ('web', 'android', 'ios') THEN
        RETURN false;
    END IF;
    -- Serialize registrations for the same user without locking other users.
    PERFORM pg_advisory_xact_lock(hashtextextended(caller::text, 0));
    IF EXISTS (SELECT 1 FROM public.referrals r WHERE r.referred_user_id = caller) THEN
        RETURN false;
    END IF;
    SELECT count(*), min(p.id::text)::uuid INTO matches, owner_id
    FROM public.profiles p WHERE lower(p.ref_code) = lower(trim(p_code));
    IF matches <> 1 OR owner_id = caller THEN
        RETURN false;
    END IF;
    INSERT INTO public.referrals (referrer_id, referred_user_id, code, channel, status)
    VALUES (owner_id, caller, gen_random_uuid()::text, p_channel, 'pending');
    RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.register_referral(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_referral(text, text) TO authenticated, service_role;
