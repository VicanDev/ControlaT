-- Migration: Check User Auth Methods (Google OAuth + Password Dual Access)
-- Description: Inspects auth.users directly to detect if the user has an encrypted password configured, 
-- regardless of whether Supabase GoTrue updated auth.identities or not.

CREATE OR REPLACE FUNCTION public.check_user_auth_methods()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_has_pass BOOLEAN := FALSE;
  v_has_google BOOLEAN := FALSE;
  v_has_email BOOLEAN := FALSE;
  v_meta_has_pass BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'has_password', false,
      'has_google', false,
      'has_email', false,
      'is_dual_access', false
    );
  END IF;

  -- 1. Verificar si auth.users tiene encrypted_password configurado y con longitud > 0
  SELECT 
    (encrypted_password IS NOT NULL AND length(encrypted_password) > 0),
    COALESCE((raw_user_meta_data->>'has_password')::BOOLEAN, false)
  INTO v_has_pass, v_meta_has_pass
  FROM auth.users
  WHERE id = v_uid;

  -- 2. Verificar identidades en auth.identities
  SELECT 
    EXISTS(SELECT 1 FROM auth.identities WHERE user_id = v_uid AND provider = 'google'),
    EXISTS(SELECT 1 FROM auth.identities WHERE user_id = v_uid AND provider = 'email')
  INTO v_has_google, v_has_email;

  -- Si en identities está email, o si en metadata dice has_password, o si encrypted_password existe
  IF v_has_email OR v_meta_has_pass THEN
    v_has_pass := TRUE;
  END IF;

  -- Si no encontró en identities pero el provider principal de app_metadata es google
  IF NOT v_has_google THEN
    SELECT EXISTS(
      SELECT 1 FROM auth.users 
      WHERE id = v_uid AND (
        raw_app_meta_data->>'provider' = 'google' OR 
        (raw_app_meta_data->'providers')::jsonb ? 'google'
      )
    ) INTO v_has_google;
  END IF;

  RETURN jsonb_build_object(
    'has_password', COALESCE(v_has_pass, false),
    'has_google', COALESCE(v_has_google, false),
    'has_email', COALESCE(v_has_email, false),
    'is_dual_access', (COALESCE(v_has_google, false) AND COALESCE(v_has_pass, false))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_user_auth_methods() TO authenticated;
