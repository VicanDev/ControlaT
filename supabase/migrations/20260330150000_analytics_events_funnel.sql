-- =====================================================
-- CONTROLAT - Analytics: tabla, track_event, RLS, funnel admin, triggers
-- - Eventos desde app: RPC track_event (auth.uid())
-- - signup: trigger en auth.users (incluye confirmación por email sin sesión)
-- - activation_first_transaction: trigger en primera fila de transactions
-- - Panel admin: RPC admin_growth_funnel_summary (sin límite de filas)
-- =====================================================

-- 1) Tabla (idempotente; columnas extra por tablas legacy)
CREATE TABLE IF NOT EXISTS public.analytics_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz NOT NULL DEFAULT now(),
    user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    event_name text NOT NULL,
    path text NOT NULL DEFAULT '',
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT analytics_events_event_name_len CHECK (char_length(event_name) <= 120)
);

ALTER TABLE public.analytics_events
    ADD COLUMN IF NOT EXISTS path text NOT NULL DEFAULT '';

ALTER TABLE public.analytics_events
    ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON TABLE public.analytics_events IS
    'Eventos de producto (funnel, bitácora). Inserts: track_event RPC, triggers, admins (logAdminAction).';

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON public.analytics_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_event_name ON public.analytics_events (event_name);
CREATE INDEX IF NOT EXISTS idx_analytics_events_user_created ON public.analytics_events (user_id, created_at DESC);

-- 2) RPC track_event (cliente autenticado; sin PII en logs)
CREATE OR REPLACE FUNCTION public.track_event(
    p_event_name text,
    p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_name text;
    v_meta jsonb := coalesce(p_metadata, '{}'::jsonb);
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;

    v_name := left(btrim(p_event_name), 50);
    IF v_name = '' THEN
        RETURN;
    END IF;

    IF length(v_meta::text) > 12000 THEN
        v_meta := jsonb_build_object('error', 'payload_too_large');
    END IF;

    INSERT INTO public.analytics_events (user_id, event_name, path, metadata)
    VALUES (v_uid, v_name, '', v_meta);
END;
$$;

COMMENT ON FUNCTION public.track_event(text, jsonb) IS
    'Inserta evento de analytics para auth.uid(). Llamado desde la app (usuarios autenticados).';

REVOKE ALL ON FUNCTION public.track_event(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_event(text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.track_event(text, jsonb) TO service_role;

-- 3) Funnel agregado (solo is_admin; evita traer miles de filas al navegador)
CREATE OR REPLACE FUNCTION public.admin_growth_funnel_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_t7 timestamptz := now() - interval '7 days';
    v_t30 timestamptz := now() - interval '30 days';
    v7 jsonb;
    v30 jsonb;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND is_admin = true
    ) THEN
        RAISE EXCEPTION 'Solo administradores pueden ver el funnel de crecimiento';
    END IF;

    SELECT jsonb_build_object(
        'signup', COUNT(*) FILTER (WHERE event_name = 'signup'),
        'onboarding_complete', COUNT(*) FILTER (WHERE event_name = 'onboarding_complete'),
        'activation_first_transaction', COUNT(*) FILTER (WHERE event_name = 'activation_first_transaction'),
        'premium_activated', COUNT(*) FILTER (WHERE event_name = 'premium_activated')
    )
    INTO v7
    FROM public.analytics_events
    WHERE created_at >= v_t7;

    SELECT jsonb_build_object(
        'signup', COUNT(*) FILTER (WHERE event_name = 'signup'),
        'onboarding_complete', COUNT(*) FILTER (WHERE event_name = 'onboarding_complete'),
        'activation_first_transaction', COUNT(*) FILTER (WHERE event_name = 'activation_first_transaction'),
        'premium_activated', COUNT(*) FILTER (WHERE event_name = 'premium_activated')
    )
    INTO v30
    FROM public.analytics_events
    WHERE created_at >= v_t30;

    RETURN jsonb_build_object(
        'days_7', coalesce(v7, '{}'::jsonb),
        'days_30', coalesce(v30, '{}'::jsonb)
    );
END;
$$;

COMMENT ON FUNCTION public.admin_growth_funnel_summary() IS
    'Conteos funnel últimos 7 y 30 días (ventana deslizante desde now() en servidor). Solo is_admin.';

REVOKE ALL ON FUNCTION public.admin_growth_funnel_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_growth_funnel_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_growth_funnel_summary() TO service_role;

-- 4) RLS
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS analytics_events_select_admin ON public.analytics_events;
CREATE POLICY analytics_events_select_admin
    ON public.analytics_events
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.is_admin = true
        )
    );

DROP POLICY IF EXISTS analytics_events_insert_own ON public.analytics_events;
CREATE POLICY analytics_events_insert_own
    ON public.analytics_events
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

REVOKE ALL ON TABLE public.analytics_events FROM PUBLIC;
GRANT SELECT, INSERT ON TABLE public.analytics_events TO authenticated;
GRANT ALL ON TABLE public.analytics_events TO service_role;

-- 5) Signup al crear usuario en Auth (sin depender de sesión en el cliente)
CREATE OR REPLACE FUNCTION public.handle_auth_user_signup_analytics()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.analytics_events (user_id, event_name, path, metadata)
    VALUES (
        NEW.id,
        'signup',
        '',
        jsonb_build_object(
            'source', 'auth.users',
            'provider', coalesce(NEW.raw_app_meta_data ->> 'provider', 'email')
        )
    );
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- No bloquear registro si analytics falla
        RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_signup_analytics ON auth.users;
CREATE TRIGGER on_auth_user_created_signup_analytics
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_signup_analytics();

-- 6) Primera transacción real (cualquier alta vía app/API)
CREATE OR REPLACE FUNCTION public.log_activation_first_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.user_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.transactions t
        WHERE t.user_id = NEW.user_id
          AND t.id IS DISTINCT FROM NEW.id
    ) THEN
        RETURN NEW;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.analytics_events e
        WHERE e.user_id = NEW.user_id
          AND e.event_name = 'activation_first_transaction'
    ) THEN
        RETURN NEW;
    END IF;

    INSERT INTO public.analytics_events (user_id, event_name, path, metadata)
    VALUES (
        NEW.user_id,
        'activation_first_transaction',
        '',
        jsonb_build_object('type', NEW.type)
    );

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_activation_first_transaction ON public.transactions;
CREATE TRIGGER tr_activation_first_transaction
    AFTER INSERT ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.log_activation_first_transaction();

-- 7) Borrado de cuenta: limpiar analytics del usuario (además de ON DELETE CASCADE)
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id uuid := auth.uid();
BEGIN
    PERFORM set_config('app.bypass_transaction_mutation_window', '1', true);

    IF v_caller_id IS NULL OR v_caller_id <> target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado');
    END IF;

    DELETE FROM public.debt_payments WHERE debt_id IN (SELECT id FROM public.debts WHERE user_id = target_user_id);
    DELETE FROM public.debts WHERE user_id = target_user_id;
    DELETE FROM public.transactions WHERE user_id = target_user_id;
    DELETE FROM public.subscriptions WHERE user_id = target_user_id;
    DELETE FROM public.budgets WHERE user_id = target_user_id;
    DELETE FROM public.goals WHERE user_id = target_user_id;
    DELETE FROM public.events WHERE user_id = target_user_id;
    DELETE FROM public.shopping_lists WHERE user_id = target_user_id;
    DELETE FROM public.account_members WHERE member_user_id = target_user_id OR account_owner_id = target_user_id;
    DELETE FROM public.accounts WHERE user_id = target_user_id;
    DELETE FROM public.consents WHERE user_id = target_user_id;
    DELETE FROM public.security_events WHERE user_id = target_user_id;
    DELETE FROM public.ai_insights_cache WHERE user_id = target_user_id;
    DELETE FROM public.ai_quota_log WHERE user_id = target_user_id;
    DELETE FROM public.analytics_events WHERE user_id = target_user_id;
    DELETE FROM public.profiles WHERE id = target_user_id;

    DELETE FROM auth.users WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;
