-- =====================================================
-- CONTROLAT - Unificar icono de categoría Alimentación
-- Migration: 20260307000005_align_alimentacion_icon.sql
-- Actualiza solo las categorías "Alimentación" que tengan
-- icono de hamburguesa (🍔) al icono de plato con cubiertos (🍽️).
-- No modifica transacciones ni otras categorías; solo el icono.
-- =====================================================

UPDATE public.categories
SET icon = '🍽️'
WHERE LOWER(TRIM(name)) IN ('alimentación', 'alimentacion')
  AND icon = '🍔';
