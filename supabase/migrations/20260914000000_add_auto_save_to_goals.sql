-- Migration: Add Multi-Auto-Save support to Goals table (Creator + Partner)
-- 100% Retrocompatible y seguro para todas las metas existentes

ALTER TABLE public.goals 
ADD COLUMN IF NOT EXISTS is_auto_save boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS auto_save_amount numeric DEFAULT NULL,
ADD COLUMN IF NOT EXISTS auto_save_frequency text DEFAULT 'monthly',
ADD COLUMN IF NOT EXISTS auto_save_day integer DEFAULT 1,
ADD COLUMN IF NOT EXISTS auto_save_account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS auto_save_last_executed date DEFAULT NULL,
ADD COLUMN IF NOT EXISTS partner_is_auto_save boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS partner_auto_save_amount numeric DEFAULT NULL,
ADD COLUMN IF NOT EXISTS partner_auto_save_frequency text DEFAULT 'monthly',
ADD COLUMN IF NOT EXISTS partner_auto_save_day integer DEFAULT 1,
ADD COLUMN IF NOT EXISTS partner_auto_save_account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS partner_auto_save_last_executed date DEFAULT NULL;

-- Comentarios descriptivos
COMMENT ON COLUMN public.goals.is_auto_save IS 'Indica si el creador de la meta tiene habilitado el débito automático';
COMMENT ON COLUMN public.goals.auto_save_amount IS 'Monto que se debita automáticamente del creador';
COMMENT ON COLUMN public.goals.auto_save_frequency IS 'Frecuencia de ahorro del creador: monthly, biweekly, weekly';
COMMENT ON COLUMN public.goals.auto_save_day IS 'Día del mes (1-31) programado para el débito automático del creador';
COMMENT ON COLUMN public.goals.auto_save_account_id IS 'Cuenta del creador de la que se debitará el dinero';
COMMENT ON COLUMN public.goals.auto_save_last_executed IS 'Fecha de la última ejecución del creador';

COMMENT ON COLUMN public.goals.partner_is_auto_save IS 'Indica si la pareja tiene habilitado su propio débito automático';
COMMENT ON COLUMN public.goals.partner_auto_save_amount IS 'Monto que se debita automáticamente de la pareja';
COMMENT ON COLUMN public.goals.partner_auto_save_frequency IS 'Frecuencia de ahorro de la pareja: monthly, biweekly, weekly';
COMMENT ON COLUMN public.goals.partner_auto_save_day IS 'Día del mes (1-31) programado para el débito de la pareja';
COMMENT ON COLUMN public.goals.partner_auto_save_account_id IS 'Cuenta de la pareja de la que se debitará el dinero';
COMMENT ON COLUMN public.goals.partner_auto_save_last_executed IS 'Fecha de la última ejecución de la pareja';
