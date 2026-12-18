-- =====================================================
-- CONTROLAT - FIX SHOPPING LISTS JOINT RLS
-- Migration: 20260901230000_fix_shopping_lists_joint_rls.sql
-- =====================================================

-- 1. Políticas RLS para shopping_lists
DROP POLICY IF EXISTS "Users can view family shopping lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users can view their own lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users can update family shopping lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users can update their own lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users can delete family shopping lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users can delete their own lists" ON public.shopping_lists;

-- SELECT: Ver listas propias o de miembros de la familia activa
CREATE POLICY "Users can view family shopping lists" ON public.shopping_lists
FOR SELECT USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
        UNION
        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
    )
);

-- UPDATE: Modificar listas si son mías o si son compartidas (joint) de la familia
CREATE POLICY "Users can update family shopping lists" ON public.shopping_lists
FOR UPDATE USING (
    user_id = auth.uid() OR (
        world = 'joint' AND (
            user_id IN (
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
                UNION
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
            )
        )
    )
);

-- DELETE: Eliminar listas si son mías o si son compartidas (joint) de la familia
CREATE POLICY "Users can delete family shopping lists" ON public.shopping_lists
FOR DELETE USING (
    user_id = auth.uid() OR (
        world = 'joint' AND (
            user_id IN (
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
                UNION
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
            )
        )
    )
);

-- 2. Políticas RLS para shopping_items
DROP POLICY IF EXISTS "Users can view family shopping items" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can view items in their own lists" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can update family shopping items" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can update items in their own lists" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can insert family shopping items" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can insert items in their own lists" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can delete family shopping items" ON public.shopping_items;
DROP POLICY IF EXISTS "Users can delete items in their own lists" ON public.shopping_items;

-- SELECT: Ver items de listas propias o de la familia
CREATE POLICY "Users can view family shopping items" ON public.shopping_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR 
            sl.user_id IN (
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
                UNION
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
            )
        )
    )
);

-- INSERT: Insertar items en listas mías o en listas compartidas (joint) de la familia
CREATE POLICY "Users can insert family shopping items" ON public.shopping_items
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR (
                sl.world = 'joint' AND (
                    sl.user_id IN (
                        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
                        UNION
                        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
                    )
                )
            )
        )
    )
);

-- UPDATE: Modificar items en listas mías o en listas compartidas (joint) de la familia
CREATE POLICY "Users can update family shopping items" ON public.shopping_items
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR (
                sl.world = 'joint' AND (
                    sl.user_id IN (
                        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
                        UNION
                        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
                    )
                )
            )
        )
    )
);

-- DELETE: Eliminar items en listas mías o en listas compartidas (joint) de la familia
CREATE POLICY "Users can delete family shopping items" ON public.shopping_items
FOR DELETE USING (
    EXISTS (
        SELECT 1 FROM public.shopping_lists sl
        WHERE sl.id = shopping_items.list_id
        AND (
            sl.user_id = auth.uid() OR (
                sl.world = 'joint' AND (
                    sl.user_id IN (
                        SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid() AND status = 'active'
                        UNION
                        SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid() AND status = 'active'
                    )
                )
            )
        )
    )
);
