-- =====================================================
-- CONTROLAT - Admin flag en profiles
-- Permite gestionar admins desde la BD en lugar de lista en código
-- =====================================================

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN profiles.is_admin IS 'Si true, el usuario puede acceder al panel /admin (anuncios, consentimientos, analíticas)';
