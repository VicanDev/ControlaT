-- =====================================================
-- CONTROLAT - Ventana de edición/eliminación de transacciones (45 días calendario)
-- Bloquea UPDATE/DELETE si transactions.date < (CURRENT_DATE - 44 días).
-- admin_delete_user y otros usos internos: set_config app.bypass_transaction_mutation_window = 1
-- =====================================================

CREATE OR REPLACE FUNCTION public.enforce_transaction_mutation_window()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cutoff date := (CURRENT_DATE - INTERVAL '44 days')::date;
BEGIN
    IF current_setting('app.bypass_transaction_mutation_window', true) = '1' THEN
        IF TG_OP = 'DELETE' THEN
            RETURN OLD;
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
        IF OLD.date < v_cutoff THEN
            RAISE EXCEPTION 'Este movimiento tiene más de 45 días (fecha contable). No se puede eliminar.';
        END IF;
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.date < v_cutoff THEN
            RAISE EXCEPTION 'Este movimiento tiene más de 45 días (fecha contable). No se puede editar.';
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_enforce_transaction_mutation_window ON public.transactions;
CREATE TRIGGER tr_enforce_transaction_mutation_window
    BEFORE UPDATE OR DELETE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_transaction_mutation_window();

COMMENT ON FUNCTION public.enforce_transaction_mutation_window() IS
    'Bloquea UPDATE/DELETE de transacciones con date fuera de los últimos 45 días calendario (hoy inclusive).';

-- Permitir borrado total de cuenta (todas las edades de movimientos)
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID := auth.uid();
BEGIN
    PERFORM set_config('app.bypass_transaction_mutation_window', '1', true);

    IF v_caller_id IS NULL OR v_caller_id <> target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado');
    END IF;

    DELETE FROM public.debt_payments      WHERE debt_id IN (SELECT id FROM public.debts WHERE user_id = target_user_id);
    DELETE FROM public.debts              WHERE user_id = target_user_id;
    DELETE FROM public.transactions       WHERE user_id = target_user_id;
    DELETE FROM public.subscriptions      WHERE user_id = target_user_id;
    DELETE FROM public.budgets            WHERE user_id = target_user_id;
    DELETE FROM public.goals              WHERE user_id = target_user_id;
    DELETE FROM public.events             WHERE user_id = target_user_id;
    DELETE FROM public.shopping_lists     WHERE user_id = target_user_id;
    DELETE FROM public.account_members    WHERE member_user_id = target_user_id OR account_owner_id = target_user_id;
    DELETE FROM public.accounts           WHERE user_id = target_user_id;
    DELETE FROM public.consents           WHERE user_id = target_user_id;
    DELETE FROM public.security_events    WHERE user_id = target_user_id;
    DELETE FROM public.ai_insights_cache  WHERE user_id = target_user_id;
    DELETE FROM public.ai_quota_log       WHERE user_id = target_user_id;
    DELETE FROM public.profiles           WHERE id = target_user_id;

    DELETE FROM auth.users WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
