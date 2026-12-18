-- =========================================================================
-- CONTROLAT - RESET SUBSCRIPTIONS WORLD TO PERSONAL
-- Migration: 20261028000000_reset_subscriptions_world_to_personal.sql
--
-- Problema: Suscripciones creadas previamente fueron guardadas o forzadas con
-- world = 'joint', causando que todas se muestren con la etiqueta '👥 COMPARTIDO'
-- en vez de conservar la etiqueta individual con el nombre de su creador
-- (ej. '👤 Rodrigo', '👤 Melissa').
--
-- Principio de Propiedad Inalienable:
-- Toda suscripción pertenece al usuario que la creó (user_id).
-- 1. Se asegura la columna 'world' con DEFAULT 'personal' y su constraint.
-- 2. Se restablecen las suscripciones a 'personal' para que cada miembro
--    de la pareja vea sus pagos recurrentes con su respectivo badge de dueño.
-- 3. Si una pareja desea compartir una suscripción para ambos, pueden
--    elegir 'COMPARTIDO' explícitamente desde la aplicación.
-- =========================================================================

DO $$
BEGIN
    -- 1. Asegurar columna world
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'subscriptions' 
        AND column_name = 'world'
    ) THEN
        ALTER TABLE public.subscriptions 
            ADD COLUMN world TEXT NOT NULL DEFAULT 'personal';
    END IF;

    -- 2. Asegurar constraint check
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'subscriptions_world_check'
    ) THEN
        ALTER TABLE public.subscriptions 
            ADD CONSTRAINT subscriptions_world_check CHECK (world IN ('personal', 'joint'));
    END IF;
END $$;

-- 3. Índices para acelerar queries filtradas por mundo y usuario
CREATE INDEX IF NOT EXISTS idx_subscriptions_world ON public.subscriptions(world);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_world ON public.subscriptions(user_id, world);

-- 4. Resetear suscripciones existentes con 'joint' a 'personal'
UPDATE public.subscriptions
SET world = 'personal'
WHERE world = 'joint';
