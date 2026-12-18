BEGIN;

-- Referral creation goes through register_referral; clients cannot forge rows.
REVOKE INSERT, UPDATE, DELETE ON public.referrals FROM PUBLIC, anon, authenticated;

-- Older installations and fresh databases have different claim schemas.
ALTER TABLE public.referral_reward_claims ADD COLUMN IF NOT EXISTS tier integer;
ALTER TABLE public.referral_reward_claims ADD COLUMN IF NOT EXISTS claimed_at timestamptz NOT NULL DEFAULT now();
-- Older app versions read these columns when displaying claim history.
ALTER TABLE public.referral_reward_claims ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid();
ALTER TABLE public.referral_reward_claims ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.claim_referral_reward(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
    profile public.profiles%ROWTYPE;
    qualified integer;
    months integer;
    tiers jsonb;
    new_end timestamptz;
BEGIN
    IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_user_id THEN
        RAISE EXCEPTION 'Acceso denegado' USING ERRCODE = '42501';
    END IF;

    -- A row lock serializes concurrent claims for the same account.
    SELECT * INTO profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('claimed_tiers', '[]'::jsonb, 'months_added', 0, 'message', 'Usuario no encontrado.');
    END IF;
    IF profile.subscription_tier = 'controlatodo' OR profile.plan_type = 'ETERNO' OR profile.is_admin IS TRUE THEN
        RETURN jsonb_build_object('claimed_tiers', '[]'::jsonb, 'months_added', 0, 'message', 'Este plan no participa en el programa de referidos.');
    END IF;
    IF EXISTS (SELECT 1 FROM public.referral_reward_claims WHERE user_id = p_user_id) THEN
        RETURN jsonb_build_object('claimed_tiers', '[]'::jsonb, 'months_added', 0, 'message', 'Ya has reclamado tu recompensa de referidos.');
    END IF;
    SELECT count(DISTINCT referred_user_id) INTO qualified FROM public.referrals
    WHERE referrer_id = p_user_id AND referred_user_id IS NOT NULL
      AND referred_user_id <> p_user_id AND status = 'qualified';
    IF qualified = 0 THEN
        RETURN jsonb_build_object('claimed_tiers', '[]'::jsonb, 'months_added', 0, 'message', 'Aún no tienes referidos calificados.');
    ELSIF qualified >= 5 THEN
        months := 6; tiers := '[1,3,5]'::jsonb;
    ELSIF qualified >= 3 THEN
        months := 3; tiers := '[1,3]'::jsonb;
    ELSE
        months := 1; tiers := '[1]'::jsonb;
    END IF;
    new_end := greatest(now(), coalesce(profile.subscription_end_date, now())) + make_interval(months => months);
    INSERT INTO public.referral_reward_claims (user_id, tier)
    VALUES (p_user_id, CASE WHEN qualified >= 5 THEN 5 WHEN qualified >= 3 THEN 3 ELSE 1 END);
    UPDATE public.profiles SET subscription_tier = 'pro', is_premium = true,
        subscription_end_date = new_end, updated_at = now() WHERE id = p_user_id;
    RETURN jsonb_build_object('claimed_tiers', tiers, 'months_added', months,
        'new_subscription_end', new_end, 'message', 'Recompensa de referidos aplicada.');
END;
$$;
REVOKE ALL ON FUNCTION public.claim_referral_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_referral_reward(uuid) TO authenticated, service_role;
COMMIT;
