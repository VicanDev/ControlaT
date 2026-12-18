-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Triggers Automáticos en Tiempo Real para Google Sheets
-- ═══════════════════════════════════════════════════════════════════════
-- Siempre que se inserte, actualice o elimine un registro financiero
-- desde la App Móvil (Kotlin), App Web (React) o WhatsApp Webhook,
-- Postgres dispara la sincronización asíncrona mediante pg_net sin demora.
-- ═══════════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.trigger_auto_sync_google_sheets()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    target_user UUID;
    target_world TEXT;
    partner_id UUID;
    has_conn BOOLEAN := false;
    partner_has_conn BOOLEAN := false;
BEGIN
    -- 1. Determinar el usuario y el ámbito del registro modificado
    IF TG_OP = 'DELETE' THEN
        target_user := OLD.user_id;
        BEGIN
            target_world := OLD.world;
        EXCEPTION WHEN OTHERS THEN
            target_world := 'personal';
        END;
    ELSE
        target_user := NEW.user_id;
        BEGIN
            target_world := NEW.world;
        EXCEPTION WHEN OTHERS THEN
            target_world := 'personal';
        END;
    END IF;

    IF target_user IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- 2. Verificar si el usuario tiene Google Sheets conectado y activo
    SELECT EXISTS (
        SELECT 1 FROM public.user_google_sheets_connections
        WHERE user_id = target_user AND is_syncing = true
    ) INTO has_conn;

    IF has_conn THEN
        -- Llamada HTTP asíncrona no bloqueante gestionada por pg_net en segundo plano
        PERFORM net.http_post(
            url := 'https://iyynbbvlczbkbluwvycy.supabase.co/functions/v1/google-sheets-oauth?action=sync-now&user_id=' || target_user::text,
            headers := jsonb_build_object(
                'Content-Type', 'application/json',
                'x-sync-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'controlat_internal_sync_secret' LIMIT 1)
            ),
            body := '{}'::jsonb
        );
    END IF;

    -- 3. Si el registro es mancomunado (joint), sincronizar también a la pareja si tiene hoja activa
    IF target_world = 'joint' THEN
        SELECT 
            CASE 
                WHEN account_owner_id = target_user THEN member_user_id 
                ELSE account_owner_id 
            END INTO partner_id
        FROM public.account_members
        WHERE (account_owner_id = target_user OR member_user_id = target_user)
          AND status = 'active'
        LIMIT 1;

        IF partner_id IS NOT NULL THEN
            SELECT EXISTS (
                SELECT 1 FROM public.user_google_sheets_connections
                WHERE user_id = partner_id AND is_syncing = true
            ) INTO partner_has_conn;

            IF partner_has_conn THEN
                PERFORM net.http_post(
                    url := 'https://iyynbbvlczbkbluwvycy.supabase.co/functions/v1/google-sheets-oauth?action=sync-now&user_id=' || partner_id::text,
                    headers := jsonb_build_object(
                        'Content-Type', 'application/json',
                        'x-sync-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'controlat_internal_sync_secret' LIMIT 1)
                    ),
                    body := '{}'::jsonb
                );
            END IF;
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
    -- Resiliencia absoluta: jamás bloquear la transacción financiera original del usuario
    RAISE WARNING 'Aviso en trigger_auto_sync_google_sheets: %', SQLERRM;
    RETURN COALESCE(NEW, OLD);
END;
$$;

-- ─── CREAR TRIGGERS EN LOS 6 MÓDULOS FINANCIEROS ───

-- 1. Transacciones
DROP TRIGGER IF EXISTS trg_auto_sync_sheets_transactions ON public.transactions;
CREATE TRIGGER trg_auto_sync_sheets_transactions
    AFTER INSERT OR UPDATE OR DELETE ON public.transactions
    FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_sync_google_sheets();

-- 2. Cuentas y Saldos
DROP TRIGGER IF EXISTS trg_auto_sync_sheets_accounts ON public.accounts;
CREATE TRIGGER trg_auto_sync_sheets_accounts
    AFTER INSERT OR UPDATE OR DELETE ON public.accounts
    FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_sync_google_sheets();

-- 3. Presupuestos
DROP TRIGGER IF EXISTS trg_auto_sync_sheets_budgets ON public.budgets;
CREATE TRIGGER trg_auto_sync_sheets_budgets
    AFTER INSERT OR UPDATE OR DELETE ON public.budgets
    FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_sync_google_sheets();

-- 4. Suscripciones
DROP TRIGGER IF EXISTS trg_auto_sync_sheets_subscriptions ON public.subscriptions;
CREATE TRIGGER trg_auto_sync_sheets_subscriptions
    AFTER INSERT OR UPDATE OR DELETE ON public.subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_sync_google_sheets();

-- 5. Deudas y Cobros
DROP TRIGGER IF EXISTS trg_auto_sync_sheets_debts ON public.debts;
CREATE TRIGGER trg_auto_sync_sheets_debts
    AFTER INSERT OR UPDATE OR DELETE ON public.debts
    FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_sync_google_sheets();

-- 6. Metas de Ahorro
DROP TRIGGER IF EXISTS trg_auto_sync_sheets_goals ON public.goals;
CREATE TRIGGER trg_auto_sync_sheets_goals
    AFTER INSERT OR UPDATE OR DELETE ON public.goals
    FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_sync_google_sheets();
