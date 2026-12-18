-- Fix: Restore RLS policies for account_members to fix Joint View Visibility
-- Migration: 20260408100000_fix_account_members_rls.sql

-- 1. Asegurar que RLS esté activado
ALTER TABLE IF EXISTS public.account_members ENABLE ROW LEVEL SECURITY;

-- 2. Eliminar políticas anteriores si existen para ser idempotentes
DROP POLICY IF EXISTS "Users can view family memberships" ON public.account_members;
DROP POLICY IF EXISTS "Users can manage their memberships" ON public.account_members;
DROP POLICY IF EXISTS "Users can view own family memberships" ON public.account_members;
DROP POLICY IF EXISTS "Owners can manage memberships" ON public.account_members;

-- 3. Política de LECTURA: Un usuario puede leer los miembros de una relación si es el Dueño o el Miembro invitado.
-- Esto desbloquea que la app en el dispositivo de "la pareja" pueda saber quién es su Familia 
-- y así solicitar a Supabase las cuentas compartidas y deudas totales.
CREATE POLICY "Users can view family memberships" ON public.account_members
FOR SELECT USING (
    account_owner_id = auth.uid() OR member_user_id = auth.uid()
);

-- 4. Política de ESCRITURA (INSERT, UPDATE, DELETE)
-- Permite que los dueños inviten, modifiquen o expulsen personas, y que el miembro pueda auto-removerse.
CREATE POLICY "Users can manage their memberships" ON public.account_members
FOR ALL USING (
    account_owner_id = auth.uid() OR member_user_id = auth.uid()
) WITH CHECK (
    account_owner_id = auth.uid() OR member_user_id = auth.uid()
);
