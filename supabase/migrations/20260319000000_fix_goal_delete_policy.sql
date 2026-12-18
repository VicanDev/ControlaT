-- Fix: Permitir que miembros de familia eliminen metas (igual que UPDATE)
-- Antes: solo auth.uid() = user_id podía eliminar
-- Ahora: el dueño O cualquier miembro de cuenta compartida puede eliminar
-- Esto resuelve el caso donde una meta creada por un familiar no se podía eliminar

DO $$
BEGIN
    DROP POLICY IF EXISTS "Users can delete own goals" ON public.goals;
    
    CREATE POLICY "Users can delete own goals" ON public.goals FOR DELETE
    USING (
        auth.uid() = user_id
        OR EXISTS (
            SELECT 1 FROM public.account_members
            WHERE status = 'active'
            AND ((account_owner_id = user_id AND member_user_id = auth.uid())
                 OR (account_owner_id = auth.uid() AND member_user_id = user_id))
        )
    );
    
    RAISE NOTICE 'Política DELETE de goals actualizada (permite familia)';
END $$;

-- Fix: Añadir política DELETE en goal_logs (no existía; bloqueaba borrar metas con logs)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'goal_logs') THEN
        DROP POLICY IF EXISTS "Users can delete family goal logs" ON public.goal_logs;
        CREATE POLICY "Users can delete family goal logs" ON public.goal_logs FOR DELETE
        USING (
            auth.uid() = user_id
            OR EXISTS (
                SELECT 1 FROM public.goals g
                WHERE g.id = goal_logs.goal_id
                AND (g.user_id = auth.uid()
                     OR EXISTS (
                         SELECT 1 FROM public.account_members am
                         WHERE am.status = 'active'
                         AND ((am.account_owner_id = g.user_id AND am.member_user_id = auth.uid())
                              OR (am.account_owner_id = auth.uid() AND am.member_user_id = g.user_id))
                     ))
            )
        );
        RAISE NOTICE 'Política DELETE de goal_logs creada';
    END IF;
END $$;
