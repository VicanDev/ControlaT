-- =========================================================================
-- HOTFIX AUTOMÁTICO: Resetear Premium de Invitados al ser Eliminados (V2)
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- Esta función recalculará el periodo de prueba original (30 días desde la creación de la cuenta)
-- de un usuario 'free' cuando es eliminado de la cuenta compartida. 
-- Si ese periodo ya expiró, le quita el Premium inmediatamente.
CREATE OR REPLACE FUNCTION public.handle_member_removal_premium_reset()
RETURNS TRIGGER AS $$
DECLARE
    v_created_at TIMESTAMPTZ;
    v_trial_end TIMESTAMPTZ;
    v_member_id UUID;
BEGIN
    -- Determinar el ID del miembro que está siendo removido o eliminado
    v_member_id := OLD.member_user_id;

    IF (TG_OP = 'UPDATE' AND OLD.status = 'active' AND NEW.status = 'removed') 
       OR (TG_OP = 'DELETE' AND OLD.status = 'active') THEN
        
        -- Obtener la fecha de creación del perfil de la persona eliminada
        SELECT created_at INTO v_created_at 
        FROM public.profiles 
        WHERE id = v_member_id;

        IF v_created_at IS NOT NULL THEN
            -- Calcular la fecha en la que debió expirar su prueba gratis de 30 días
            v_trial_end := v_created_at + INTERVAL '30 days';
            
            -- Si su periodo de prueba de 30 días ya pasó (Usuario Antiguo):
            -- Le quitamos el Premium y limpiamos la fecha de expiración heredada.
            IF v_trial_end <= NOW() THEN
                UPDATE public.profiles
                SET is_premium = FALSE,
                    plan_type = 'free',
                    subscription_end_date = NULL
                WHERE id = v_member_id
                  AND plan_type = 'free';
            -- Si aún está dentro de sus 30 días de gracia (Usuario Nuevo):
            -- Le devolvemos su fecha de prueba original (borrando los 180 días de su ex-pareja)
            ELSE
                UPDATE public.profiles
                SET is_premium = TRUE,
                    plan_type = 'free',
                    subscription_end_date = v_trial_end
                WHERE id = v_member_id
                  AND plan_type = 'free';
            END IF;
        ELSE
            -- Si no se encuentra la fecha de creación por alguna razón, por seguridad lo ponemos en free
            UPDATE public.profiles
            SET is_premium = FALSE,
                plan_type = 'free',
                subscription_end_date = NULL
            WHERE id = v_member_id
              AND plan_type = 'free';
        END IF;
          
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Crear el disparador en la tabla account_members
DROP TRIGGER IF EXISTS tr_member_removal_premium_reset ON public.account_members;

CREATE TRIGGER tr_member_removal_premium_reset
AFTER UPDATE OR DELETE ON public.account_members
FOR EACH ROW
EXECUTE FUNCTION public.handle_member_removal_premium_reset();

DO $$
BEGIN
    RAISE NOTICE '¡Hotfix de recalculación de Premium aplicado con éxito!';
END $$;
