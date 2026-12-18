-- =========================================================================
-- ACTIVACIÓN DE SEGURIDAD (RLS) EN LA TABLA DE INVITACIONES
-- Ejecutar en el SQL Editor de Supabase para corregir la fuga de datos
-- =========================================================================

-- 1. Habilitar explícitamente RLS en la tabla invitations (estaba desactivada)
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- 2. Asegurar que las políticas seguras estén creadas y vigentes
DROP POLICY IF EXISTS "Users can view own invitations" ON public.invitations;
DROP POLICY IF EXISTS "Owners can send invitations" ON public.invitations;
DROP POLICY IF EXISTS "Recipients can update invitations" ON public.invitations;
DROP POLICY IF EXISTS "Owners can delete invitations" ON public.invitations;

-- LECTURA: El creador de la invitación o el destinatario (por su email) son los únicos que pueden verla
CREATE POLICY "Users can view own invitations"
ON public.invitations FOR SELECT
USING (
    inviter_id = auth.uid()
    OR invitee_email = auth.email()
);

-- INSERCIÓN: Solo el dueño de la cuenta puede enviar/crear invitaciones bajo su propio ID
CREATE POLICY "Owners can send invitations"
ON public.invitations FOR INSERT
WITH CHECK (inviter_id = auth.uid());

-- ACTUALIZACIÓN: Solo el destinatario (por email) puede aceptar o rechazar la invitación (cambiar su estado)
CREATE POLICY "Recipients can update invitations"
ON public.invitations FOR UPDATE
USING (invitee_email = auth.email())
WITH CHECK (invitee_email = auth.email());

-- ELIMINACIÓN: Solo el creador de la invitación puede cancelarla/eliminarla
CREATE POLICY "Owners can delete invitations"
ON public.invitations FOR DELETE
USING (inviter_id = auth.uid());

DO $$
BEGIN
    RAISE NOTICE '¡Seguridad RLS activada en invitations y políticas aplicadas con éxito!';
END $$;
