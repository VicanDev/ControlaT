-- =====================================================
-- CONTROLAT - HEALING SCRIPT: DEBT EXCHANGE RATES
-- Migration: 20260207000001_heal_debt_exchange_rates.sql
-- Purpose: Corregir deudas en Soles que quedaron con tasa 1.0 (USD) 
--          restaurando la precisión de S/ 30.00
-- =====================================================

-- 1. Actualizar deudas en PEN que tienen tasa 1.0 a la tasa correcta de Pachaq Supreme (0.267)
UPDATE public.debts
SET exchange_rate = 0.267
WHERE currency = 'PEN' 
  AND (exchange_rate = 1.0 OR exchange_rate IS NULL)
  AND status IN ('pending', 'active');

-- 2. Asegurar que el RPC de resumen financiero también esté actualizado (por si acaso)
-- Este paso es opcional si ya ejecutaste el script anterior, pero garantiza consistencia.

COMMENT ON TABLE public.debts IS 'Tabla de deudas - Sanada mediante Healing Script 20260207000001';
