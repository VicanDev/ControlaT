-- =========================================================================
-- DESACTIVACIÓN DE RLS EN LA TABLA PROFILES
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- Desactivar RLS en profiles para evitar que las restricciones de seguridad
-- bloqueen la lectura cruzada del perfil de la pareja (Juan/María).
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    RAISE NOTICE '¡RLS desactivado en profiles con éxito para permitir sincronización cruzada!';
END $$;
