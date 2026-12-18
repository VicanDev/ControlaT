-- =====================================================
-- CONTROLAT - Categories Slug for Smart Categorization
-- Migration: 20260306000000_categories_slug_column.sql
-- Añade columna slug y backfill para categorización por slugs invariantes
-- =====================================================

-- 1. Añadir columna slug (nullable para categorías existentes sin mapeo)
ALTER TABLE public.categories
ADD COLUMN IF NOT EXISTS slug text;

-- 2. Backfill: Mapear nombres conocidos a slugs técnicos
-- Las categorías que no coincidan quedan con slug = null
UPDATE public.categories SET slug = 'transport' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'transporte', 'transportes'
    )
);

UPDATE public.categories SET slug = 'food' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'alimentación', 'alimentacion', 'alimentos', 'comida', 'comidas'
    )
);

UPDATE public.categories SET slug = 'shopping' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'compras', 'supermercado', 'mercado'
    )
);

UPDATE public.categories SET slug = 'utilities' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'servicios', 'servicio'
    )
);

UPDATE public.categories SET slug = 'entertainment' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'entretenimiento', 'entretenimientos'
    )
);

UPDATE public.categories SET slug = 'health' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'salud'
    )
);

UPDATE public.categories SET slug = 'education' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'educación', 'educacion', 'educativa'
    )
);

UPDATE public.categories SET slug = 'home' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'hogar', 'casa', 'vivienda'
    )
);

UPDATE public.categories SET slug = 'personal_care' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'cuidado personal', 'belleza', 'cuidado'
    )
);

UPDATE public.categories SET slug = 'debt' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'deudas', 'deuda', 'préstamos', 'prestamos', 'préstamos y créditos', 'prestamos y creditos'
    )
);

UPDATE public.categories SET slug = 'savings' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'ahorro', 'ahorros', 'inversión', 'inversion'
    )
);

UPDATE public.categories SET slug = 'gifts' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'regalos', 'regalo', 'donaciones', 'donacion'
    )
);

UPDATE public.categories SET slug = 'other' WHERE slug IS NULL AND (
    LOWER(TRIM(name)) IN (
        'otros', 'varios', 'general', 'otro'
    )
);

-- 3. Índice para búsquedas por slug (opcional, mejora performance)
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug) WHERE slug IS NOT NULL;

-- 4. Índice compuesto para getCategoryBySlug (user_id + slug)
CREATE INDEX IF NOT EXISTS idx_categories_user_slug ON public.categories(user_id, slug) WHERE slug IS NOT NULL;
