-- =========================================================================
-- CONTROLAT - RESET GOALS WORLD TO PERSONAL
-- Problema: Cuando los usuarios crean metas estando en modo mancomunado,
-- el sistema las guardaba con world = 'joint' automáticamente, sin que el
-- usuario las hubiera marcado intencionalmente como compartidas.
--
-- La solución es resetear TODAS las metas a world = 'personal'.
-- El usuario puede marcar manualmente las que quiera compartir con su pareja
-- desde el menú "Hacer COMPARTIDA" en la app.
-- =========================================================================

-- Resetear TODAS las metas a 'personal' (sin importar el dueño)
-- Esto afecta a todas las metas de todos los usuarios.
UPDATE public.goals
SET world = 'personal'
WHERE world = 'joint';

-- Verificación: contar cuántas quedaron en 'joint' (deberían ser 0)
-- SELECT COUNT(*) FROM public.goals WHERE world = 'joint';
