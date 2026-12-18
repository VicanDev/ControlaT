-- Migration: 20260901120000_fix_reminders_joint_visibility.sql
-- Fix: Permitir visibilidad y gestión de recordatorios a miembros de la cuenta compartida / mundo mancomunado

-- 1. Asegurar columna 'world' e índices en reminders
ALTER TABLE public.reminders
    ADD COLUMN IF NOT EXISTS world TEXT NOT NULL DEFAULT 'personal';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'reminders_world_check'
    ) THEN
        ALTER TABLE public.reminders ADD CONSTRAINT reminders_world_check CHECK (world IN ('personal', 'joint'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reminders_world ON public.reminders(world);
CREATE INDEX IF NOT EXISTS idx_reminders_user_world ON public.reminders(user_id, world);

-- 2. Actualizar políticas de RLS para Recordatorios
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can view family reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can insert own reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can update family reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can delete family reminders" ON public.reminders;

-- Política de lectura (SELECT): Permite ver mis recordatorios, los compartidos o los de mi pareja en cuenta mancomunada
CREATE POLICY "Users can view family reminders" ON public.reminders
FOR SELECT USING (
    user_id = auth.uid() OR 
    world = 'joint' OR
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);

-- Política de inserción (INSERT): Cada usuario inserta a su nombre
CREATE POLICY "Users can insert own reminders" ON public.reminders
FOR INSERT WITH CHECK (
    user_id = auth.uid()
);

-- Política de actualización (UPDATE): Dueño o miembros de la cuenta familiar
CREATE POLICY "Users can update family reminders" ON public.reminders
FOR UPDATE USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);

-- Política de eliminación (DELETE): Dueño o miembros de la cuenta familiar
CREATE POLICY "Users can delete family reminders" ON public.reminders
FOR DELETE USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);
