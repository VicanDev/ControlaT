-- =========================================================================
-- CONTROLAT - AUTO SYNC PARTNER TIER TRIGGER & IMMEDIATE CLEANUP
-- Garantiza de forma 100% automática a nivel de Base de Datos que:
-- 1. Si el dueño no es ControlaTodo, el invitado pasa a Básico (Free) al instante.
-- 2. Si el dueño pasa a ControlaTodo, el invitado hereda ControlaTodo.
-- 3. Funciona con triggers automáticos, webhooks y consultas directas sin intervención manual.
-- =========================================================================

-- 1. FUNCIÓN TRIGGER PARA PROPAGAR CAMBIOS DEL DUEÑO AL INVITADO
CREATE OR REPLACE FUNCTION public.fn_sync_partner_subscription_tier()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_partner_id UUID;
    v_is_owner_controlatodo BOOLEAN;
BEGIN
    -- Verificar si el perfil modificado es dueño de alguna pareja activa
    FOR v_partner_id IN
        SELECT member_user_id
        FROM public.account_members
        WHERE account_owner_id = NEW.id
          AND status IN ('active', 'accepted')
    LOOP
        v_is_owner_controlatodo := (
            NEW.is_admin = TRUE
            OR NEW.plan_type = 'ETERNO'
            OR (
                NEW.is_premium = TRUE
                AND LOWER(COALESCE(NEW.subscription_tier, '')) = 'controlatodo'
                AND (NEW.subscription_end_date IS NULL OR NEW.subscription_end_date > NOW())
            )
        );

        IF v_is_owner_controlatodo THEN
            -- Heredar ControlaTodo al invitado
            UPDATE public.profiles
            SET
                is_premium            = TRUE,
                plan_type             = NEW.plan_type,
                subscription_tier     = 'controlatodo',
                subscription_end_date = NEW.subscription_end_date
            WHERE id = v_partner_id
              AND is_admin = FALSE
              AND plan_type != 'ETERNO';
        ELSE
            -- El dueño es Pro, Básico o expiró: El invitado vuelve a BÁSICO automáticamente
            UPDATE public.profiles
            SET
                is_premium            = FALSE,
                plan_type             = 'Free',
                subscription_tier     = 'basic',
                subscription_end_date = NULL
            WHERE id = v_partner_id
              AND is_admin = FALSE
              AND plan_type != 'ETERNO';
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;

-- 2. CREAR EL TRIGGER EN LA TABLA PROFILES
DROP TRIGGER IF EXISTS trg_sync_partner_subscription_tier ON public.profiles;

CREATE TRIGGER trg_sync_partner_subscription_tier
AFTER UPDATE OF is_premium, subscription_tier, plan_type, subscription_end_date ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_partner_subscription_tier();

-- 3. LIMPIEZA EXHAUSTIVA INMEDIATA DE TODOS LOS REGISTROS HISTÓRICOS
-- Resetea a básico a cualquier usuario invitado cuyo dueño no sea ControlaTodo activo
UPDATE public.profiles p
SET
    is_premium            = FALSE,
    plan_type             = 'Free',
    subscription_tier     = 'basic',
    subscription_end_date = NULL
WHERE p.id IN (
    SELECT am.member_user_id
    FROM public.account_members am
    JOIN public.profiles owner ON owner.id = am.account_owner_id
    WHERE (
        owner.is_premium = FALSE
        OR LOWER(COALESCE(owner.subscription_tier, '')) != 'controlatodo'
        OR (owner.subscription_end_date IS NOT NULL AND owner.subscription_end_date <= NOW())
    )
    AND owner.is_admin = FALSE
    AND owner.plan_type != 'ETERNO'
)
AND p.is_admin = FALSE
AND p.plan_type != 'ETERNO';
