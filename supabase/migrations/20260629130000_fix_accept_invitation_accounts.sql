-- =========================================================================
-- REPARACIÓN DEL ERROR "Error al aceptar invitación" (Paso final)
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- El error ocurre porque al aceptar la invitación, tu celular intenta 
-- actualizar las cuentas de tu pareja para ponerlas en modo "Mancomunado".
-- Por seguridad, la base de datos bloqueaba que pudieras editar las cuentas de otro.
-- Aquí le damos permiso a los "Miembros Activos" de actualizar las cuentas de su familia.

-- 1. Eliminar política vieja si existe
DROP POLICY IF EXISTS "Members can update joint accounts" ON public.accounts;
DROP POLICY IF EXISTS "Users can update own accounts" ON public.accounts;
DROP POLICY IF EXISTS "Users and Members can update accounts" ON public.accounts;

-- 2. Crear nueva política combinada (Dueño o Miembros)
CREATE POLICY "Users and Members can update accounts" ON public.accounts
FOR UPDATE
USING (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id 
        FROM public.account_members 
        WHERE member_user_id = auth.uid() AND status = 'active'
    )
)
WITH CHECK (
    user_id = auth.uid() OR 
    user_id IN (
        SELECT account_owner_id 
        FROM public.account_members 
        WHERE member_user_id = auth.uid() AND status = 'active'
    )
);

DO $$
BEGIN
    RAISE NOTICE '¡Política de actualización de cuentas corregida con éxito!';
END $$;
