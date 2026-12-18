-- Migration: 20260408105000_fix_rls_accounts.sql
-- Fix: Reemplazar el uso del RPC en las políticas RLS por SQL estándar
-- Esto previene problemas de "set-returning functions in WHERE" o incompatibilidad de tipos uuid vs record

-- 1. Restaurar política nativa para Cuentas
DROP POLICY IF EXISTS "Users can view family accounts" ON public.accounts;

CREATE POLICY "Users can view family accounts" ON public.accounts
FOR SELECT USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);

-- 2. Restaurar política nativa para Transacciones
DROP POLICY IF EXISTS "Users can view family transactions" ON public.transactions;

CREATE POLICY "Users can view family transactions" ON public.transactions
FOR SELECT USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);

-- 3. Restaurar política nativa para Deudas
DROP POLICY IF EXISTS "Users can view family debts" ON public.debts;

CREATE POLICY "Users can view family debts" ON public.debts
FOR SELECT USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);
