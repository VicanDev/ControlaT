-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Migración: sheet_sync_integration
-- ═══════════════════════════════════════════════════════════════════════
-- Añade soporte para sincronización en tiempo real con Google Sheets y Excel:
-- 1. Columna sheet_sync_token en profiles (único e indexado)
-- 2. Funciones RPC get_or_create_sheet_sync_token y regenerate_sheet_sync_token
-- ═══════════════════════════════════════════════════════════════════════

-- 1. Añadir columna si no existe
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS sheet_sync_token TEXT UNIQUE;

-- 2. Índice para búsquedas ultrarrápidas desde la Edge Function
CREATE INDEX IF NOT EXISTS idx_profiles_sheet_sync_token 
ON public.profiles(sheet_sync_token) 
WHERE sheet_sync_token IS NOT NULL;

-- 3. RPC: Obtener o generar token de sincronización del usuario autenticado
CREATE OR REPLACE FUNCTION public.get_or_create_sheet_sync_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_user_id UUID;
    v_token TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    -- Buscar token existente
    SELECT sheet_sync_token INTO v_token
    FROM public.profiles
    WHERE id = v_user_id;

    -- Si no existe, generar uno criptográficamente seguro
    IF v_token IS NULL OR trim(v_token) = '' THEN
        v_token := 'ct_live_' || encode(gen_random_bytes(24), 'hex');
        UPDATE public.profiles
        SET sheet_sync_token = v_token,
            updated_at = NOW()
        WHERE id = v_user_id;
    END IF;

    RETURN v_token;
END;
$$;

-- 4. RPC: Regenerar token (por si el usuario desea revocar el anterior)
CREATE OR REPLACE FUNCTION public.regenerate_sheet_sync_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_user_id UUID;
    v_new_token TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    v_new_token := 'ct_live_' || encode(gen_random_bytes(24), 'hex');

    UPDATE public.profiles
    SET sheet_sync_token = v_new_token,
        updated_at = NOW()
    WHERE id = v_user_id;

    RETURN v_new_token;
END;
$$;

-- Permisos de ejecución a usuarios autenticados
GRANT EXECUTE ON FUNCTION public.get_or_create_sheet_sync_token() TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_sheet_sync_token() TO authenticated;
