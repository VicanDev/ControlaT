-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Migración: Estado de Sesión Conversacional en WhatsApp (3 Pasos)
-- ═══════════════════════════════════════════════════════════════════════

ALTER TABLE profiles 
  ADD COLUMN IF NOT EXISTS whatsapp_session JSONB DEFAULT NULL;

COMMENT ON COLUMN profiles.whatsapp_session IS 'Almacena el estado temporal de la conversación guiada en WhatsApp (Paso 1 -> Paso 2 -> Paso 3)';
