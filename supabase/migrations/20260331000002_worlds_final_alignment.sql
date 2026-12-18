-- =====================================================
-- CONTROLAT - WORLDS FINAL ALIGNMENT
-- Migration: 20260331000002_worlds_final_alignment.sql
-- 
-- Finaliza la alineación de mundos para Presupuestos y Compras.
-- =====================================================

-- ───────────────────────────────────────────────────
-- 1. COLUMNA WORLD EN BUDGETS
-- ───────────────────────────────────────────────────
ALTER TABLE public.budgets
    ADD COLUMN IF NOT EXISTS world TEXT NOT NULL DEFAULT 'personal'
    CONSTRAINT budgets_world_check CHECK (world IN ('personal', 'joint'));

CREATE INDEX IF NOT EXISTS idx_budgets_world ON public.budgets(world);
CREATE INDEX IF NOT EXISTS idx_budgets_user_world ON public.budgets(user_id, world);

-- ───────────────────────────────────────────────────
-- 2. COLUMNA WORLD EN SHOPPING_LISTS
-- ───────────────────────────────────────────────────
ALTER TABLE public.shopping_lists
    ADD COLUMN IF NOT EXISTS world TEXT NOT NULL DEFAULT 'personal'
    CONSTRAINT shopping_lists_world_check CHECK (world IN ('personal', 'joint'));

-- Migrar datos antiguos de is_joint a world
UPDATE public.shopping_lists 
SET world = 'joint' 
WHERE is_joint = true;

CREATE INDEX IF NOT EXISTS idx_shopping_lists_world ON public.shopping_lists(world);

-- ───────────────────────────────────────────────────
-- 3. VERIFICACIÓN FINAL
-- ───────────────────────────────────────────────────
DO $$
BEGIN
    RAISE NOTICE '[ControlaT] Migración de alineación final completada satisfactioriamente.';
    RAISE NOTICE '[ControlaT] - Columna world en budgets: OK';
    RAISE NOTICE '[ControlaT] - Columna world en shopping_lists: OK';
    RAISE NOTICE '[ControlaT] - Datos is_joint migrados: OK';
END;
$$;
