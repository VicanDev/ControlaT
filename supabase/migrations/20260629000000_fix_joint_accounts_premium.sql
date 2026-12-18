-- =========================================================================
-- SCRIPT DE REPARACIÓN DE CUENTAS MANCOMUNADAS (INVITACIONES Y PREMIUM)
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- PARTE 1: ARREGLAR LA ACEPTACIÓN DE INVITACIONES (account_members)
-- -------------------------------------------------------------------------
-- Permite que un invitado (invitee) pueda insertarse a sí mismo en la cuenta
-- mancomunada si es que tiene una invitación validada.

DROP POLICY IF EXISTS "Invitees can join the account" ON public.account_members;

CREATE POLICY "Invitees can join the account" ON public.account_members
FOR INSERT 
WITH CHECK (
    auth.uid() = member_user_id
    AND EXISTS (
        SELECT 1 FROM public.invitations
        WHERE inviter_id = account_owner_id
        AND invitee_email = (SELECT email FROM auth.users WHERE id = auth.uid())
        AND status IN ('accepted', 'pending')
    )
);

-- PARTE 2: ARREGLAR LA HERENCIA PREMIUM EN ANDROID (profiles)
-- -------------------------------------------------------------------------
-- Recientemente se bloqueó el acceso a la tabla 'profiles' para mayor seguridad.
-- Esto rompió la capacidad de la app de Android para saber si tu pareja es Premium.
-- Esta política devuelve el acceso de lectura EXCLUSIVAMENTE entre familiares, 
-- usando la función segura (RPC) que ya existe.

DROP POLICY IF EXISTS "Joint account members can view each other" ON public.profiles;

CREATE POLICY "Joint account members can view each other" ON public.profiles 
FOR SELECT 
USING (
    id IN (SELECT public.get_account_family_ids_rpc())
);

-- Refrescamos los permisos por si acaso
ALTER TABLE public.account_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Mensaje de éxito
DO $$
BEGIN
    RAISE NOTICE '¡Reparación de Cuentas Mancomunadas aplicada con éxito!';
END $$;
