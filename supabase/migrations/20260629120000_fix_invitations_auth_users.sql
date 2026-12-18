-- =========================================================================
-- CORRECCIÓN: Políticas de invitations que usan auth.users (bloqueado)
-- Ejecutar en el SQL Editor de Supabase
-- El error "permission denied for table users" ocurre porque auth.users
-- no es accesible directamente. Usamos auth.email() en su lugar.
-- =========================================================================

-- 1. Reemplazar política SELECT (el invitee la ve por su email)
DROP POLICY IF EXISTS "Users can view own invitations" ON public.invitations;

CREATE POLICY "Users can view own invitations"
ON public.invitations FOR SELECT
USING (
    inviter_id = auth.uid()
    OR invitee_email = auth.email()
);

-- 2. La política INSERT ya estaba correcta (no la tocamos)
-- Solo la recreamos para asegurarnos que esté
DROP POLICY IF EXISTS "Owners can send invitations" ON public.invitations;

CREATE POLICY "Owners can send invitations"
ON public.invitations FOR INSERT
WITH CHECK (inviter_id = auth.uid());

-- 3. Reemplazar política UPDATE (el invitee acepta/rechaza)
DROP POLICY IF EXISTS "Recipients can update invitations" ON public.invitations;

CREATE POLICY "Recipients can update invitations"
ON public.invitations FOR UPDATE
USING (invitee_email = auth.email())
WITH CHECK (invitee_email = auth.email());

-- 4. La política DELETE ya estaba correcta
DROP POLICY IF EXISTS "Owners can delete invitations" ON public.invitations;

CREATE POLICY "Owners can delete invitations"
ON public.invitations FOR DELETE
USING (inviter_id = auth.uid());

-- 5. También corregir la política de account_members que puse antes
-- que también usaba auth.users (igualmente bloqueado)
DROP POLICY IF EXISTS "Invitees can join the account" ON public.account_members;

CREATE POLICY "Invitees can join the account" ON public.account_members
FOR INSERT
WITH CHECK (
    auth.uid() = member_user_id
    AND EXISTS (
        SELECT 1 FROM public.invitations
        WHERE inviter_id = account_owner_id
        AND invitee_email = auth.email()
        AND status IN ('accepted', 'pending')
    )
);

DO $$
BEGIN
    RAISE NOTICE '¡Corrección aplicada! Las políticas ya no usan auth.users.';
END $$;
