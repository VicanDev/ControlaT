-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Migración: Soporte para Asistente de WhatsApp (Fase 5)
-- ═══════════════════════════════════════════════════════════════════════
-- Ejecutar en Supabase Dashboard → SQL Editor
-- ═══════════════════════════════════════════════════════════════════════

-- 1. Añadir columna whatsapp_phone a la tabla profiles
--    Guardamos el número con código de país, sin "+", igual como Meta lo envía.
--    Ejemplo: "51987654321" (Perú +51 + número de 9 dígitos)
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS whatsapp_phone TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_linked_at TIMESTAMPTZ DEFAULT NULL;

-- Índice para búsquedas rápidas por número (el webhook lo hará en cada mensaje)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_whatsapp_phone
  ON profiles(whatsapp_phone)
  WHERE whatsapp_phone IS NOT NULL;

-- 2. Añadir columna origin a la tabla transactions
--    Para saber si el registro vino de: app, whatsapp, android_autofill, etc.
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS origin TEXT DEFAULT 'app';

-- Comentario explicativo en la BD
COMMENT ON COLUMN transactions.origin IS 'Origen del registro: app | whatsapp | android_autofill | import';
COMMENT ON COLUMN profiles.whatsapp_phone IS 'Número de WhatsApp vinculado (con código de país, sin "+"). Ejemplo: 51987654321';

-- 3. RLS: Solo el propio usuario puede ver/modificar su whatsapp_phone
--    (La Edge Function usa service_role_key, así que puede leer todo)
-- Las políticas existentes de profiles ya cubren esto automáticamente.

-- 4. Función RPC para vincular WhatsApp de forma segura desde la app
CREATE OR REPLACE FUNCTION link_whatsapp_phone(p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_existing UUID;
BEGIN
    -- Obtener el usuario autenticado
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- Verificar que el número no esté ya vinculado a OTRA cuenta
    SELECT id INTO v_existing
    FROM profiles
    WHERE whatsapp_phone = p_phone AND id != v_user_id;

    IF v_existing IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Este número ya está vinculado a otra cuenta');
    END IF;

    -- Actualizar el perfil del usuario actual
    UPDATE profiles
    SET
        whatsapp_phone = p_phone,
        whatsapp_linked_at = NOW()
    WHERE id = v_user_id;

    RETURN jsonb_build_object('success', true, 'message', 'WhatsApp vinculado correctamente');
END;
$$;

-- 5. Función RPC para desvincular WhatsApp
CREATE OR REPLACE FUNCTION unlink_whatsapp_phone()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    UPDATE profiles
    SET
        whatsapp_phone = NULL,
        whatsapp_linked_at = NULL
    WHERE id = v_user_id;

    RETURN jsonb_build_object('success', true, 'message', 'WhatsApp desvinculado correctamente');
END;
$$;
