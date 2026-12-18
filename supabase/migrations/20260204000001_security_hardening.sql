-- =====================================================
-- CONTROLAT - SECURITY HARDENING (OWASP COMPLIANCE)
-- Migration: 20260204000001_security_hardening.sql
-- =====================================================

-- 1. Endurecimiento de get_bank_grade_stats
-- Asegura que un usuario no pueda ver datos de otros a menos que sean familia/mancomunados
CREATE OR REPLACE FUNCTION public.get_bank_grade_stats(
    p_user_id UUID DEFAULT auth.uid(),
    p_start_date DATE DEFAULT (CURRENT_DATE - INTERVAL '1 month')::DATE,
    p_end_date DATE DEFAULT CURRENT_DATE,
    p_target_currency TEXT DEFAULT 'PEN'
)
RETURNS TABLE (
    total_income NUMERIC,
    total_expense NUMERIC,
    balance NUMERIC,
    transaction_count BIGINT
) AS $$
DECLARE
    v_caller_id UUID := auth.uid();
BEGIN
    -- SEGURIDAD: Validar acceso
    -- Si el llamante no es p_user_id, verificar si son parte de la misma cuenta mancomunada
    IF v_caller_id IS NOT NULL AND v_caller_id <> p_user_id THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.account_members 
            WHERE (account_owner_id = v_caller_id AND member_user_id = p_user_id)
            OR (account_owner_id = p_user_id AND member_user_id = v_caller_id)
        ) THEN
            RAISE EXCEPTION 'Acceso Denegado: No tienes permiso para ver las estadísticas de este perfil.';
        END IF;
    END IF;

    -- Si no hay auth.uid() (ej. ejecutado desde consola interna), usamos p_user_id directamente
    -- pero en producción Supabase siempre proveerá auth.uid()

    RETURN QUERY
    WITH family_member_ids AS (
        -- El alcance de los datos incluye al usuario y su grupo familiar directo
        SELECT am.member_user_id FROM public.account_members am WHERE am.account_owner_id = p_user_id
        UNION
        SELECT am.account_owner_id FROM public.account_members am WHERE am.member_user_id = p_user_id
        UNION
        SELECT p_user_id
    )
    SELECT 
        COALESCE(SUM(fn_convert_amount(amount, currency, p_target_currency, exchange_rate)) FILTER (WHERE type = 'income'), 0) as total_income,
        COALESCE(SUM(fn_convert_amount(amount, currency, p_target_currency, exchange_rate)) FILTER (WHERE type = 'expense'), 0) as total_expense,
        COALESCE(SUM(
            CASE WHEN type = 'income' THEN fn_convert_amount(amount, currency, p_target_currency, exchange_rate)
                 ELSE -fn_convert_amount(amount, currency, p_target_currency, exchange_rate) END
        ), 0) as balance,
        COUNT(*) as transaction_count
    FROM public.transactions
    WHERE user_id IN (SELECT * FROM family_member_ids)
    AND date BETWEEN p_start_date AND p_end_date;
END;
$$ LANGUAGE plpgsql STABLE;

-- 2. Asegurar RLS en Tablas Financieras Críticas
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;

-- 3. Políticas de Acceso para Cuentas Mancomunadas (Broken Access Control Prevention)

-- Transacciones: Ver mis transacciones o las de mi grupo familiar
DROP POLICY IF EXISTS "Users can view family transactions" ON public.transactions;
CREATE POLICY "Users can view family transactions" ON public.transactions
FOR SELECT USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
        UNION
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
    )
);

-- Cuentas: Ver mis cuentas o las que comparto
DROP POLICY IF EXISTS "Users can view family accounts" ON public.accounts;
CREATE POLICY "Users can view family accounts" ON public.accounts
FOR SELECT USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
        UNION
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
    )
);

-- Pagos de Deuda: Acceso según relación
DROP POLICY IF EXISTS "Users can view family debt payments" ON public.debt_payments;
CREATE POLICY "Users can view family debt payments" ON public.debt_payments
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.debts d
        WHERE d.id = debt_payments.debt_id
        AND (
            d.user_id = auth.uid() OR 
            d.user_id IN (
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                UNION
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
            )
        )
    )
);

-- 4. Restricción de Funciones Administrativas
-- La función de snapshots solo debe ser ejecutable por el sistema o admin si es necesario
REVOKE ALL ON FUNCTION public.create_monthly_snapshot(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_monthly_snapshot(DATE) TO service_role;
-- Permitir al usuario autenticado disparar su propio snapshot si la UI lo requiere (opcional)
-- GRANT EXECUTE ON FUNCTION public.create_monthly_snapshot(DATE) TO authenticated;
