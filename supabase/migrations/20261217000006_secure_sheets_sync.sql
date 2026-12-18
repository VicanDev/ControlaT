-- Configure controlat_internal_sync_secret in Supabase Vault before applying.
-- The Edge Function must use the same value through INTERNAL_SYNC_SECRET.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'controlat_internal_sync_secret' AND decrypted_secret <> '') THEN
        RAISE EXCEPTION 'Configure the Google Sheets sync secret in Vault before applying this migration';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.trigger_auto_sync_google_sheets()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    sync_secret text;
    target_user UUID;
    target_world TEXT;
    partner_id UUID;
    has_conn BOOLEAN := false;
    partner_has_conn BOOLEAN := false;
BEGIN
    SELECT decrypted_secret INTO sync_secret FROM vault.decrypted_secrets WHERE name = 'controlat_internal_sync_secret' LIMIT 1;
    IF sync_secret IS NULL OR sync_secret = '' THEN
        RAISE WARNING 'Google Sheets sync secret is not configured';
        RETURN COALESCE(NEW, OLD);
    END IF;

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
                'x-sync-secret', sync_secret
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
                        'x-sync-secret', sync_secret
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
