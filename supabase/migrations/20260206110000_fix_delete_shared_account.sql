-- Modificación de delete_account_safely para soportar cuentas compartidas
-- El problema anterior era que, al intentar eliminar físicamente una cuenta sin transacciones
-- fallaba por la restricción de llave foránea en 'account_owners'.

CREATE OR REPLACE FUNCTION public.delete_account_safely(p_account_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_transaction_count INT;
    v_account_name TEXT;
    v_is_shared BOOLEAN;
BEGIN
    -- Verificar si existe la cuenta y obtener nombre en una sola consulta
    SELECT name, is_shared INTO v_account_name, v_is_shared FROM public.accounts WHERE id = p_account_id;
    
    IF v_account_name IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'Cuenta no encontrada');
    END IF;

    -- Contar transacciones asociadas a esta cuenta
    SELECT COUNT(*) INTO v_transaction_count FROM public.transactions WHERE account_id = p_account_id;

    IF v_transaction_count > 0 THEN
        -- Soft Delete (Archivar)
        -- En caso de cuentas compartidas, simplemente la desactivamos.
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
        
        -- PASO CRÍTICO: Si es cuenta compartida (o tiene rows en account_owners), 
        -- primero eliminamos las referencias en account_owners para evitar error de FK.
        DELETE FROM public.account_owners WHERE account_id = p_account_id;

        -- Ahora sí es seguro eliminar la cuenta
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
