-- =========================================================================
-- CONTROLAT - RESET ACCOUNTS WORLD TO PERSONAL
-- Problema: En la migración 20260407000003_deep_world_synchronization.sql
-- se forzó world = 'joint' a todas las cuentas de usuarios en pareja activa.
-- Esto causó que las cuentas personales de cada miembro (débito, crédito,
-- ahorros personales) se mostraran con la etiqueta '👥 COMPARTIDO' en vez
-- de la etiqueta con el nombre del dueño ('👤 Rodrigo', '🔒 Melissa').
--
-- Solución:
-- 1. Normalizar a 'personal' todas las cuentas que NO hayan sido marcadas
--    explícitamente como cuentas compartidas (is_shared = true).
-- 2. Mantener como 'joint' únicamente las cuentas que tienen is_shared = true.
-- =========================================================================

UPDATE public.accounts
SET world = 'personal'
WHERE world = 'joint'
  AND (is_shared IS NULL OR is_shared = false);
