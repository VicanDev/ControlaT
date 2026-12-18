-- Función RPC para manejar la eliminación segura de cuentas
-- Si no tiene transacciones -> Hard Delete (Eliminación física)
-- Si tiene transacciones -> Soft Delete (Archivar/Desactivar)

CREATE OR REPLACE FUNCTION public.delete_account_safely(p_account_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_transaction_count INT;
    v_account_name TEXT;
BEGIN
    -- Verificar si existe la cuenta y obtener nombre en una sola consulta
    SELECT name INTO v_account_name FROM public.accounts WHERE id = p_account_id;
    
    IF v_account_name IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'Cuenta no encontrada');
    END IF;

    -- Verificar permisos (aunque RLS debería manejarlo, doble check es bueno)
    -- Asumimos que si puede ejecutar esto, tiene permiso sobre la cuenta via RLS

    -- Contar transacciones asociadas a esta cuenta
    SELECT COUNT(*) INTO v_transaction_count FROM public.transactions WHERE account_id = p_account_id;

    IF v_transaction_count > 0 THEN
        -- Soft Delete (Archivar)
        UPDATE public.accounts 
        SET is_active = false 
        WHERE id = p_account_id;
        
        RETURN jsonb_build_object(
            'success', true, 
            'action', 'archived', 
            'message', format('La cuenta "%s" ha sido archivada porque tiene %s movimientos asociados.', v_account_name, v_transaction_count)
        );
    ELSE
        -- Hard Delete (Eliminar definitivamente)
        DELETE FROM public.accounts WHERE id = p_account_id;
        
        RETURN jsonb_build_object(
            'success', true, 
            'action', 'deleted', 
            'message', format('La cuenta "%s" ha sido eliminada permanentemente.', v_account_name)
        );
    END IF;

EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;
