-- =====================================================
-- CONTROLAT - Script Maestro C1/C3: Blindaje RLS + Corrección AI Quota
-- Fecha: 2025-03-05
-- Ejecutar en SQL Editor de Supabase
-- =====================================================

-- =====================================================
-- PARTE 1: CORRECCIÓN AI QUOTA (Multi-usuario)
-- =====================================================

-- 1.1 Agregar columna user_id a ai_quota_log
ALTER TABLE public.ai_quota_log 
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 1.2 Eliminar constraint UNIQUE en date (debe hacerse antes de modificar datos)
ALTER TABLE public.ai_quota_log DROP CONSTRAINT IF EXISTS ai_quota_log_date_key;

-- 1.3 Eliminar datos legacy (cuota global incorrecta - sin user_id)
DELETE FROM public.ai_quota_log WHERE user_id IS NULL;

-- 1.4 Hacer user_id NOT NULL (después de eliminar legacy)
ALTER TABLE public.ai_quota_log 
ALTER COLUMN user_id SET NOT NULL;

-- 1.5 Crear índice único compuesto (user_id, date)
CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_quota_log_user_date 
ON public.ai_quota_log (user_id, date);

-- 1.6 Renombrar trigger function existente y crear RPC para app
DROP TRIGGER IF EXISTS trigger_increment_quota ON public.ai_insights_cache;

CREATE OR REPLACE FUNCTION public.increment_ai_quota_trigger()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.ai_quota_log (user_id, date, requests_used, updated_at)
    VALUES (NEW.user_id, CURRENT_DATE, 1, NOW())
    ON CONFLICT (user_id, date)
    DO UPDATE SET 
        requests_used = public.ai_quota_log.requests_used + 1,
        updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trigger_increment_quota
    AFTER INSERT ON public.ai_insights_cache
    FOR EACH ROW
    WHEN (NEW.source = 'gemini')
    EXECUTE FUNCTION public.increment_ai_quota_trigger();

-- 1.7 RPC para llamadas desde la app (usa auth.uid())
CREATE OR REPLACE FUNCTION public.increment_ai_quota(p_date DATE DEFAULT CURRENT_DATE)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No authenticated user';
    END IF;
    
    INSERT INTO public.ai_quota_log (user_id, date, requests_used, updated_at)
    VALUES (v_user_id, p_date, 1, NOW())
    ON CONFLICT (user_id, date)
    DO UPDATE SET 
        requests_used = public.ai_quota_log.requests_used + 1,
        updated_at = NOW();
END;
$$;

COMMENT ON FUNCTION public.increment_ai_quota(DATE) IS 'Incrementa quota de IA por usuario autenticado';

GRANT EXECUTE ON FUNCTION public.increment_ai_quota(DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_ai_quota(DATE) TO service_role;

-- =====================================================
-- PARTE 2: HABILITAR RLS EN TODAS LAS TABLAS CRÍTICAS
-- =====================================================

DO $$
DECLARE
    t TEXT;
    tables_to_protect TEXT[] := ARRAY[
        'transactions', 'accounts', 'debts', 'subscriptions', 'goals', 'events', 'budgets',
        'invitations', 'account_members', 'profiles', 'consents', 'security_events',
        'user_subscriptions', 'goal_logs', 'debt_payments', 'shopping_lists', 'shopping_items',
        'categories', 'ai_insights_cache', 'ai_quota_log', 'activity_log'
    ];
BEGIN
    FOREACH t IN ARRAY tables_to_protect
    LOOP
        BEGIN
            EXECUTE format('ALTER TABLE IF EXISTS public.%I ENABLE ROW LEVEL SECURITY', t);
            RAISE NOTICE 'RLS habilitado: %', t;
        EXCEPTION WHEN undefined_table THEN
            RAISE NOTICE 'Tabla no existe (omitida): %', t;
        END;
    END LOOP;
END $$;

-- transaction_comments si existe
ALTER TABLE IF EXISTS public.transaction_comments ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PARTE 3: POLÍTICAS RLS (Usuario o Familia)
-- =====================================================

-- Helper: política base "usuario o familia vía account_members"
-- Aplicamos políticas donde no existan o las reemplazamos

-- GOALS (idempotente: DROP antes de CREATE)
DO $$
BEGIN
    DROP POLICY IF EXISTS "Users can view their own goals" ON public.goals;
    DROP POLICY IF EXISTS "Users can insert their own goals" ON public.goals;
    DROP POLICY IF EXISTS "Users can update their own goals" ON public.goals;
    DROP POLICY IF EXISTS "Users can delete their own goals" ON public.goals;
    DROP POLICY IF EXISTS "Users see own and family goals" ON public.goals;
    DROP POLICY IF EXISTS "Users can insert own goals" ON public.goals;
    DROP POLICY IF EXISTS "Users can update own and family goals" ON public.goals;
    DROP POLICY IF EXISTS "Users can delete own goals" ON public.goals;
    
    CREATE POLICY "Users see own and family goals" ON public.goals FOR SELECT
        USING (
            auth.uid() = user_id
            OR EXISTS (
                SELECT 1 FROM public.account_members
                WHERE status = 'active'
                AND ((account_owner_id = user_id AND member_user_id = auth.uid())
                     OR (account_owner_id = auth.uid() AND member_user_id = user_id))
            )
            OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
        );
    
    CREATE POLICY "Users can insert own goals" ON public.goals FOR INSERT
    WITH CHECK (auth.uid() = user_id);
    
    CREATE POLICY "Users can update own and family goals" ON public.goals FOR UPDATE
    USING (
        auth.uid() = user_id
        OR EXISTS (
            SELECT 1 FROM public.account_members
            WHERE status = 'active'
            AND ((account_owner_id = user_id AND member_user_id = auth.uid())
                 OR (account_owner_id = auth.uid() AND member_user_id = user_id))
        )
    );
    
    CREATE POLICY "Users can delete own goals" ON public.goals FOR DELETE
    USING (auth.uid() = user_id);
    
    RAISE NOTICE 'Políticas goals creadas';
END $$;

-- EVENTS (idempotente)
DO $$
BEGIN
    DROP POLICY IF EXISTS "Users can view their own events" ON public.events;
    DROP POLICY IF EXISTS "Users can insert their own events" ON public.events;
    DROP POLICY IF EXISTS "Users can update their own events" ON public.events;
    DROP POLICY IF EXISTS "Users can delete their own events" ON public.events;
    DROP POLICY IF EXISTS "Users see own and family events" ON public.events;
    DROP POLICY IF EXISTS "Users can insert own events" ON public.events;
    DROP POLICY IF EXISTS "Users can update own and family events" ON public.events;
    DROP POLICY IF EXISTS "Users can delete own events" ON public.events;
    
    CREATE POLICY "Users see own and family events" ON public.events FOR SELECT
        USING (
            auth.uid() = user_id
            OR EXISTS (
                SELECT 1 FROM public.account_members
                WHERE status = 'active'
                AND ((account_owner_id = user_id AND member_user_id = auth.uid())
                     OR (account_owner_id = auth.uid() AND member_user_id = user_id))
            )
            OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
        );
    
    CREATE POLICY "Users can insert own events" ON public.events FOR INSERT
    WITH CHECK (auth.uid() = user_id);
    
    CREATE POLICY "Users can update own and family events" ON public.events FOR UPDATE
    USING (
        auth.uid() = user_id
        OR EXISTS (
            SELECT 1 FROM public.account_members
            WHERE status = 'active'
            AND ((account_owner_id = user_id AND member_user_id = auth.uid())
                 OR (account_owner_id = auth.uid() AND member_user_id = user_id))
        )
    );
    
    CREATE POLICY "Users can delete own events" ON public.events FOR DELETE
    USING (auth.uid() = user_id);
    
    RAISE NOTICE 'Políticas events creadas';
END $$;

-- GOAL_LOGS (idempotente)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'goal_logs') THEN
        DROP POLICY IF EXISTS "Users see own goal logs" ON public.goal_logs;
        DROP POLICY IF EXISTS "Users can insert goal logs" ON public.goal_logs;
        DROP POLICY IF EXISTS "Users see family goal logs" ON public.goal_logs;
        DROP POLICY IF EXISTS "Users can insert own goal logs" ON public.goal_logs;
        
        CREATE POLICY "Users see family goal logs" ON public.goal_logs FOR SELECT
        USING (
            auth.uid() = user_id
            OR EXISTS (
                SELECT 1 FROM public.goals g
                WHERE g.id = goal_logs.goal_id
                AND (g.user_id = auth.uid()
                     OR EXISTS (
                         SELECT 1 FROM public.account_members am
                         WHERE am.status = 'active'
                         AND ((am.account_owner_id = g.user_id AND am.member_user_id = auth.uid())
                              OR (am.account_owner_id = auth.uid() AND am.member_user_id = g.user_id))
                     ))
            )
        );
        
        CREATE POLICY "Users can insert own goal logs" ON public.goal_logs FOR INSERT
        WITH CHECK (auth.uid() = user_id);
        
        RAISE NOTICE 'Políticas goal_logs creadas';
    END IF;
END $$;

-- PROFILES (idempotente)
DO $$
BEGIN
    DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
    DROP POLICY IF EXISTS "Users see own profile" ON public.profiles;
    
    CREATE POLICY "Users see own profile" ON public.profiles FOR SELECT
    USING (auth.uid() = id);
    
    CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE
    USING (auth.uid() = id);
    
    CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);
    
    RAISE NOTICE 'Políticas profiles actualizadas';
END $$;

-- USER_SUBSCRIPTIONS (idempotente)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_subscriptions') THEN
        DROP POLICY IF EXISTS "Users see own subscription" ON public.user_subscriptions;
        DROP POLICY IF EXISTS "Users can update own subscription" ON public.user_subscriptions;
        
        CREATE POLICY "Users see own subscription" ON public.user_subscriptions FOR SELECT
        USING (auth.uid() = user_id);
        
        CREATE POLICY "Users can update own subscription" ON public.user_subscriptions FOR UPDATE
        USING (auth.uid() = user_id);
        
        RAISE NOTICE 'Políticas user_subscriptions actualizadas';
    END IF;
END $$;

-- AI_QUOTA_LOG (idempotente)
DROP POLICY IF EXISTS "Admins see quota logs" ON public.ai_quota_log;
DROP POLICY IF EXISTS "Users see own quota" ON public.ai_quota_log;
DROP POLICY IF EXISTS "Admins see all quota" ON public.ai_quota_log;

CREATE POLICY "Users see own quota" ON public.ai_quota_log FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins see all quota" ON public.ai_quota_log FOR SELECT
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Permitir INSERT/UPDATE solo vía funciones SECURITY DEFINER (trigger y RPC)
-- No policy para INSERT/UPDATE directo desde usuarios; las funciones lo hacen.

-- =====================================================
-- PARTE 4: SCRIPT DE VERIFICACIÓN
-- =====================================================
-- Ejecutar esta consulta al final para comprobar el estado:

/*
-- COPIA Y EJECUTA ESTA CONSULTA EN SQL EDITOR PARA VERIFICAR:

-- 4.1 Tablas con RLS
SELECT 
    schemaname,
    tablename,
    rowsecurity AS rls_activo
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN (
    'transactions', 'accounts', 'debts', 'subscriptions', 'goals', 'events', 'budgets',
    'invitations', 'account_members', 'profiles', 'consents', 'security_events',
    'user_subscriptions', 'goal_logs', 'debt_payments', 'shopping_lists', 'shopping_items',
    'categories', 'ai_insights_cache', 'ai_quota_log', 'activity_log', 'transaction_comments'
)
ORDER BY tablename;

-- 4.2 Funciones SECURITY DEFINER
SELECT 
    n.nspname AS schema,
    p.proname AS function_name,
    CASE WHEN p.prosecdef THEN 'SECURITY DEFINER' ELSE 'SECURITY INVOKER' END AS security
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
AND p.proname IN (
    'increment_ai_quota', 'increment_ai_quota_trigger', 'delete_account_safely',
    'get_smart_balance', 'get_unified_finance_overview', 'admin_delete_user',
    'create_monthly_snapshot', 'admin_get_user_stats', 'increment_ai_quota'
)
ORDER BY p.proname;

-- 4.3 Verificar ai_quota_log tiene user_id
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'ai_quota_log'
ORDER BY ordinal_position;
*/

-- Mensaje final
DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Blindaje C1/C3 completado.';
    RAISE NOTICE 'Ejecuta las consultas de verificación (comentadas al final del script) para confirmar.';
    RAISE NOTICE '========================================';
END $$;
