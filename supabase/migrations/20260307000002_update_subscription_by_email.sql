-- Función RPC llamada por el webhook de MercadoPago para otorgar Premium
-- al usuario que acaba de pagar, buscándolo por email.
DROP FUNCTION IF EXISTS update_subscription_by_email(TEXT, TEXT, INT);

CREATE OR REPLACE FUNCTION update_subscription_by_email(
    p_email     TEXT,
    p_plan_type TEXT,
    p_months    INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id   UUID;
    v_expires   TIMESTAMPTZ;
    v_plan_type TEXT;
BEGIN
    -- Buscar el usuario por email en auth.users
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = p_email
    LIMIT 1;

    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Usuario no encontrado: ' || p_email);
    END IF;

    -- Normalizar plan_type al contrato que usa el frontend
    v_plan_type := CASE
        WHEN LOWER(COALESCE(p_plan_type, '')) = 'lifetime' THEN 'lifetime'
        ELSE 'monthly'
    END;

    -- Calcular nueva fecha de expiración (extiende si ya tenía Premium)
    -- Fuente de verdad: subscription_end_date
    SELECT CASE
               WHEN v_plan_type = 'lifetime' THEN NULL
               ELSE GREATEST(NOW(), COALESCE(subscription_end_date, NOW()))
                    + (p_months || ' months')::INTERVAL
           END
    INTO v_expires
    FROM profiles
    WHERE id = v_user_id;

    -- Actualizar perfil con el contrato que consume el frontend
    UPDATE profiles
    SET
        is_premium            = TRUE,
        plan_type             = v_plan_type,
        subscription_end_date = v_expires,
        updated_at            = NOW()
    WHERE id = v_user_id;

    RETURN jsonb_build_object(
        'success',  true,
        'user_id',  v_user_id,
        'plan',     v_plan_type,
        'expires',  v_expires
    );
END;
$$;

-- Solo el service role puede llamar esta función (el webhook usa service role key)
REVOKE ALL ON FUNCTION update_subscription_by_email(TEXT, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION update_subscription_by_email(TEXT, TEXT, INT) TO service_role;
