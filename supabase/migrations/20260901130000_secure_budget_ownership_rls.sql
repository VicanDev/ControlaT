-- ==============================================================================
-- MIGRATION: 20260901130000_secure_budget_ownership_rls.sql
-- DESCRIPCIÓN: Blindaje de seguridad en presupuestos (Budgets).
-- 1. Presupuestos personales (world = 'personal'): Solo el creador (user_id) puede actualizar o eliminar.
-- 2. Presupuestos compartidos (world = 'joint'): Ambos miembros activos pueden actualizar o eliminar.
-- 3. Lectura (SELECT): Ambos miembros activos pueden ver todos los presupuestos familiares.
-- ==============================================================================

-- 1. ELIMINAR POLÍTICAS ANTERIORES DE UPDATE Y DELETE
DROP POLICY IF EXISTS "Users can delete shared budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can delete their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can delete own or shared budgets" ON public.budgets;

DROP POLICY IF EXISTS "Users can update shared budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can update own or shared budgets" ON public.budgets;

-- 2. NUEVA POLÍTICA DE ELIMINACIÓN (DELETE)
-- Permite eliminar si:
-- a) Es mi propio presupuesto (auth.uid() = user_id)
-- b) O es un presupuesto compartido ('joint') y soy miembro activo con rol 'owner' o 'co-owner'
CREATE POLICY "Users can delete own or shared budgets"
ON public.budgets FOR DELETE
USING (
    auth.uid() = user_id
    OR
    (
        world = 'joint'
        AND EXISTS (
            SELECT 1 FROM public.account_members
            WHERE status = 'active'
            AND (account_owner_id = user_id OR member_user_id = user_id)
            AND (member_user_id = auth.uid() OR account_owner_id = auth.uid())
            AND role IN ('owner', 'co-owner')
        )
    )
);

-- 3. NUEVA POLÍTICA DE ACTUALIZACIÓN (UPDATE)
-- Permite actualizar si:
-- a) Es mi propio presupuesto (auth.uid() = user_id)
-- b) O es un presupuesto compartido ('joint') y soy miembro activo
CREATE POLICY "Users can update own or shared budgets"
ON public.budgets FOR UPDATE
USING (
    auth.uid() = user_id
    OR
    (
        world = 'joint'
        AND EXISTS (
            SELECT 1 FROM public.account_members
            WHERE status = 'active'
            AND (account_owner_id = user_id OR member_user_id = user_id)
            AND (member_user_id = auth.uid() OR account_owner_id = auth.uid())
        )
    )
);
