-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Migración: Añadir is_default a la tabla accounts
-- ═══════════════════════════════════════════════════════════════════════

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT FALSE;

COMMENT ON COLUMN accounts.is_default IS 'Marca la cuenta predeterminada del usuario para WhatsApp y registros rápidos';
