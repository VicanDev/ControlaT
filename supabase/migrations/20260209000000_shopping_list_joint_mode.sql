-- =====================================================
-- CONTROLAT - SHOPPING LIST JOINT MODE
-- Migration: 20260209000000_shopping_list_joint_mode.sql
-- =====================================================

-- 1. Añadir columna is_joint a shopping_lists
ALTER TABLE public.shopping_lists 
ADD COLUMN IF NOT EXISTS is_joint BOOLEAN DEFAULT FALSE;

-- 2. Actualizar políticas RLS para shopping_lists
-- Permitir ver listas si soy el dueño O si es compartida y soy de la familia
DROP POLICY IF EXISTS "Users can view their own lists" ON public.shopping_lists;
CREATE POLICY "Users can view family shopping lists" ON public.shopping_lists
FOR SELECT USING (
    user_id = auth.uid() OR (
        is_joint = TRUE AND (
            user_id IN (
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                UNION
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
            )
        )
    )
);

-- Permitir actualizar listas si soy el dueño O si es compartida y soy de la familia
DROP POLICY IF EXISTS "Users can update their own lists" ON public.shopping_lists;
CREATE POLICY "Users can update family shopping lists" ON public.shopping_lists
FOR UPDATE USING (
    user_id = auth.uid() OR (
        is_joint = TRUE AND (
            user_id IN (
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                UNION
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
            )
        )
    )
);

-- 3. Actualizar políticas RLS para shopping_items
-- Los items heredan los permisos de la lista padre
DROP POLICY IF EXISTS "Users can view items in their own lists" ON public.shopping_items;
CREATE POLICY "Users can view family shopping items" ON public.shopping_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR (
                sl.is_joint = TRUE AND (
                    sl.user_id IN (
                        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                        UNION
                        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
                    )
                )
            )
        )
    )
);

DROP POLICY IF EXISTS "Users can update items in their own lists" ON public.shopping_items;
CREATE POLICY "Users can update family shopping items" ON public.shopping_items
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR (
                sl.is_joint = TRUE AND (
                    sl.user_id IN (
                        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                        UNION
                        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
                    )
                )
            )
        )
    )
);

-- También permitir insertar ítems si la lista es compartida o mía
DROP POLICY IF EXISTS "Users can insert items in their own lists" ON public.shopping_items;
CREATE POLICY "Users can insert family shopping items" ON public.shopping_items
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR (
                sl.is_joint = TRUE AND (
                    sl.user_id IN (
                        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                        UNION
                        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
                    )
                )
            )
        )
    )
);
