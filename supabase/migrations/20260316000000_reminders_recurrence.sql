-- =====================================================
-- CONTROLAT - Recordatorios genéricos (recurrencia)
-- Añade tipo de recurrencia a la tabla reminders
-- =====================================================

ALTER TABLE reminders
ADD COLUMN IF NOT EXISTS recurrence_type TEXT NOT NULL DEFAULT 'none'
    CHECK (recurrence_type IN (
        'none',
        'daily',
        'weekly',
        'monthly',
        'quarterly',
        'semiannual',
        'annual'
    ));

COMMENT ON COLUMN reminders.recurrence_type IS 'Tipo de recurrencia del recordatorio: none|daily|weekly|monthly|quarterly|semiannual|annual';

