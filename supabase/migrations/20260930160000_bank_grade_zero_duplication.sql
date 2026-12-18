-- ============================================================================
-- CONTROLAT — BANK-GRADE ZERO DUPLICATION SHIELD & CLEANUP (CAPA 1)
-- Migration: 20260930160000_bank_grade_zero_duplication.sql
-- ============================================================================
-- 1. Eliminar definitivamente el trigger y función que creaba copias espejo (mirror_of)
--    duplicando transacciones mancomunadas como personales en la base de datos.
DROP TRIGGER IF EXISTS trg_mirror_joint_transaction ON public.transactions;
DROP FUNCTION IF EXISTS public.fn_mirror_joint_transaction();

-- 2. Purgar todas las transacciones espejo duplicadas que quedaron en la base de datos
DELETE FROM public.transactions WHERE mirror_of IS NOT NULL;

-- 3. Añadir columna whatsapp_last_message_id para deduplicación estricta de webhooks de Meta
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_last_message_id TEXT DEFAULT NULL;

-- 4. Notificar
DO $$
BEGIN
    RAISE NOTICE '[ControlaT] Blindaje Capa 1: Triggers duplicadores eliminados, transacciones espejo purgadas y deduplicación de WhatsApp activada.';
END $$;
