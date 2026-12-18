-- =========================================================================
-- RE-ACTIVAR RLS EN PROFILES DE FORMA SEGURA Y SEPARADA (V3)
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- 1. Re-activar RLS en public.profiles para garantizar la seguridad de los perfiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 2. Limpiar políticas de SELECT anteriores
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Joint account members can view each other" ON public.profiles;
DROP POLICY IF EXISTS "Users can view family profiles" ON public.profiles;

-- 3. Política 1: El usuario SIEMPRE puede leer su propio perfil (Directo, sin subconsultas)
-- Esto garantiza que la app nunca falle al iniciar sesión o cargar tu propio perfil (evita desvíos al tutorial).
CREATE POLICY "Users can view own profile" ON public.profiles
FOR SELECT USING (
    auth.uid() = id
);

-- 4. Política 2: El usuario puede leer el perfil de su pareja (Usando el RPC seguro SECURITY DEFINER)
-- Esto permite la lectura cruzada para heredar Premium sin causar conflictos en los joins de la app.
CREATE POLICY "Joint account members can view each other" ON public.profiles
FOR SELECT USING (
    id IN (SELECT public.get_account_family_ids_rpc())
);

DO $$
BEGIN
    RAISE NOTICE '¡RLS corregido y asegurado en profiles sin conflictos de carga!';
END $$;
