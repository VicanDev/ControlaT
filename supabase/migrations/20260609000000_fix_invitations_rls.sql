-- ============================================================
-- SECURITY FIX: Re-enable RLS on invitations table
-- Migration: 20260609000000_fix_invitations_rls.sql
-- 
-- Reason: Migration 20260115000003_fix_joint_account_visibility.sql
-- disabled RLS on 'invitations' as an emergency fix. This left
-- all invitations visible to any authenticated user (data leak).
-- This migration re-enables RLS with correct CRUD policies.
-- ============================================================

-- 1. Asegurar que RLS esté habilitado en invitations
ALTER TABLE IF EXISTS public.invitations ENABLE ROW LEVEL SECURITY;

-- 2. Eliminar cualquier política anterior para ser idempotentes
DROP POLICY IF EXISTS "Users can view own invitations" ON public.invitations;
DROP POLICY IF EXISTS "Owners can send invitations" ON public.invitations;
DROP POLICY IF EXISTS "Recipients can update invitations" ON public.invitations;
DROP POLICY IF EXISTS "Owners can delete invitations" ON public.invitations;
DROP POLICY IF EXISTS "Users can manage invitations" ON public.invitations;

-- 3. Política SELECT: Un usuario puede ver una invitación solo si:
--    A) Es el dueño de la cuenta que envió la invitación
--    B) Es el destinatario de la invitación (por email o por user_id)
-- 3. Crear nuevas políticas seguras
-- 3. Crear nuevas políticas seguras usando 'inviter_id' y 'invitee_email'
CREATE POLICY "Users can view own invitations"
ON public.invitations FOR SELECT
USING (inviter_id = auth.uid() OR invitee_email = (SELECT email FROM auth.users WHERE id = auth.uid() LIMIT 1));

CREATE POLICY "Owners can send invitations"
ON public.invitations FOR INSERT
WITH CHECK (inviter_id = auth.uid());

CREATE POLICY "Recipients can update invitations"
ON public.invitations FOR UPDATE
USING (invitee_email = (SELECT email FROM auth.users WHERE id = auth.uid() LIMIT 1))
WITH CHECK (invitee_email = (SELECT email FROM auth.users WHERE id = auth.uid() LIMIT 1));

CREATE POLICY "Owners can delete invitations"
ON public.invitations FOR DELETE
USING (inviter_id = auth.uid());

-- 7. Verificación: Asegurar que account_members también tiene RLS habilitado
--    (fue re-habilitado en 20260408100000 pero verificamos aquí también)
ALTER TABLE IF EXISTS public.account_members ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- VERIFICACIÓN POST-MIGRACIÓN (ejecutar manualmente si se desea):
-- SELECT relname, relrowsecurity FROM pg_class
-- WHERE relname IN ('invitations', 'account_members', 'profiles', 'transactions');
-- Todas deben mostrar relrowsecurity = TRUE
-- ============================================================
