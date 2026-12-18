-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Migración: Seguridad Estricta WhatsApp y ControlaTodo
-- ═══════════════════════════════════════════════════════════════════════
-- Asegura que solo usuarios con Plan ControlaTodo activo (o Admin/ETERNO)
-- puedan vincular su teléfono y usar el Asistente de WhatsApp.
-- ═══════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.link_whatsapp_phone(p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_profile RECORD;
    v_existing UUID;
    v_is_authorized BOOLEAN := FALSE;
    v_partner_id UUID;
    v_partner RECORD;
BEGIN
    -- 1. Obtener usuario autenticado
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- 2. Obtener perfil del usuario
    SELECT id, is_admin, role, plan_type, subscription_tier, subscription_end_date
    INTO v_profile
    FROM public.profiles
    WHERE id = v_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Perfil de usuario no encontrado');
    END IF;

    -- 3. Verificar si el usuario es Admin o ETERNO
    IF v_profile.is_admin = TRUE OR v_profile.role = 'admin' OR UPPER(COALESCE(v_profile.plan_type, '')) = 'ETERNO' THEN
        v_is_authorized := TRUE;
    -- 4. Verificar si tiene Plan ControlaTodo activo directo y no vencido
    ELSIF (LOWER(COALESCE(v_profile.subscription_tier, '')) = 'controlatodo' OR LOWER(COALESCE(v_profile.plan_type, '')) = 'controlatodo')
          AND (v_profile.subscription_end_date IS NULL OR v_profile.subscription_end_date > NOW()) THEN
        v_is_authorized := TRUE;
    ELSE
        -- 5. Verificar si hereda ControlaTodo de su pareja mancomunada activa
        SELECT 
            CASE WHEN member_user_id = v_user_id THEN account_owner_id ELSE member_user_id END
        INTO v_partner_id
        FROM public.account_members
        WHERE (member_user_id = v_user_id OR account_owner_id = v_user_id)
          AND status = 'active'
        LIMIT 1;

        IF v_partner_id IS NOT NULL THEN
            SELECT is_admin, role, plan_type, subscription_tier, subscription_end_date
            INTO v_partner
            FROM public.profiles
            WHERE id = v_partner_id;

            IF FOUND THEN
                IF v_partner.is_admin = TRUE OR v_partner.role = 'admin' OR UPPER(COALESCE(v_partner.plan_type, '')) = 'ETERNO' THEN
                    v_is_authorized := TRUE;
                ELSIF (LOWER(COALESCE(v_partner.subscription_tier, '')) = 'controlatodo' OR LOWER(COALESCE(v_partner.plan_type, '')) = 'controlatodo')
                      AND (v_partner.subscription_end_date IS NULL OR v_partner.subscription_end_date > NOW()) THEN
                    v_is_authorized := TRUE;
                END IF;
            END IF;
        END IF;
    END IF;

    -- Si no está autorizado, bloquear vinculación
    IF NOT v_is_authorized THEN
        RETURN jsonb_build_object('success', false, 'error', 'El Asistente de WhatsApp es un beneficio exclusivo del Plan ControlaTodo.');
    END IF;

    -- 6. Verificar que el teléfono no esté en uso por otra cuenta
    SELECT id INTO v_existing
    FROM public.profiles
    WHERE whatsapp_phone = p_phone AND id != v_user_id;

    IF v_existing IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Este número de WhatsApp ya se encuentra vinculado a otra cuenta.');
    END IF;

    -- 7. Vincular número
    UPDATE public.profiles
    SET
        whatsapp_phone = p_phone,
        whatsapp_linked_at = NOW()
    WHERE id = v_user_id;

    RETURN jsonb_build_object('success', true, 'message', 'WhatsApp vinculado correctamente.');
END;
$$;
