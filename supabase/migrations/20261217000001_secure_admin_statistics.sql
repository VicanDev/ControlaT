-- Preserve the existing implementations behind authenticated admin checks.
-- Run after the emergency restrictions in the preceding migration.
BEGIN;

ALTER FUNCTION public.admin_get_user_stats() RENAME TO admin_get_user_stats_internal;
ALTER FUNCTION public.get_admin_analytics_overview() RENAME TO get_admin_analytics_overview_internal;
ALTER FUNCTION public.admin_get_user_stats_internal() SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.get_admin_analytics_overview_internal() SET search_path = pg_catalog, public, auth;
REVOKE ALL ON FUNCTION public.admin_get_user_stats_internal() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_admin_analytics_overview_internal() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.admin_get_user_stats()
RETURNS TABLE(id uuid, email text, created_at timestamptz, last_seen timestamptz,
    is_premium boolean, subscription_end_date timestamptz, transaction_count bigint, balance numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin IS TRUE
    ) THEN
        RAISE EXCEPTION 'Acceso denegado' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.admin_get_user_stats_internal();
END;
$$;

CREATE FUNCTION public.get_admin_analytics_overview()
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin IS TRUE
    ) THEN
        RAISE EXCEPTION 'Acceso denegado' USING ERRCODE = '42501';
    END IF;
    RETURN public.get_admin_analytics_overview_internal();
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_stats() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_admin_analytics_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_user_stats() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_analytics_overview() TO authenticated, service_role;

-- Fail the transaction if an unauthenticated caller can invoke either wrapper.
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '', true);
    BEGIN
        PERFORM public.admin_get_user_stats();
        RAISE EXCEPTION 'admin_get_user_stats accepted an anonymous caller';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.get_admin_analytics_overview();
        RAISE EXCEPTION 'get_admin_analytics_overview accepted an anonymous caller';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;
COMMIT;
