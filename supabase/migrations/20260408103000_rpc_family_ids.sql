-- Migration: 20260408103000_rpc_family_ids.sql
-- Fix: Implement explicit RPC for resolving family IDs to bypass any nested RLS context issues

-- 1. Create a secure RPC that resolves family IDs overriding RLS restrictions.
-- This ensures that both the owner and the member always receive the exact same family group IDs.
CREATE OR REPLACE FUNCTION public.get_account_family_ids_rpc()
RETURNS SETOF uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
BEGIN
    RETURN QUERY
    SELECT member_user_id AS family_id FROM public.account_members WHERE account_owner_id = v_user_id AND status = 'active'
    UNION
    SELECT account_owner_id AS family_id FROM public.account_members WHERE member_user_id = v_user_id AND status = 'active'
    UNION
    SELECT v_user_id AS family_id;
END;
$$;

-- 2. Update the Accounts Read Policy to use this infallible RPC function.
-- This eliminates the possibility of the subqueries failing in the member's RLS evaluation context.
DROP POLICY IF EXISTS "Users can view family accounts" ON public.accounts;

CREATE POLICY "Users can view family accounts" ON public.accounts
FOR SELECT USING (
    user_id IN (SELECT public.get_account_family_ids_rpc())
);

-- 3. Update the Transactions Read Policy to also use the same RPC function for complete parity.
DROP POLICY IF EXISTS "Users can view family transactions" ON public.transactions;

CREATE POLICY "Users can view family transactions" ON public.transactions
FOR SELECT USING (
    user_id IN (SELECT public.get_account_family_ids_rpc())
);

-- 4. Aligner las Deudas (Debts) para mayor integridad.
DROP POLICY IF EXISTS "Users can view family debts" ON public.debts;

CREATE POLICY "Users can view family debts" ON public.debts
FOR SELECT USING (
    user_id IN (SELECT public.get_account_family_ids_rpc())
);
