-- =====================================================
-- CONTROLAT - DEBT INSTALLMENTS & START DATE
-- Migration: 20260205000002_debt_installments.sql
-- =====================================================

-- 1. Añadir columnas de trazabilidad temporal y cuotas
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS start_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS installment_count INTEGER DEFAULT 1 CHECK (installment_count >= 1);
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS installment_frequency TEXT DEFAULT 'monthly' CHECK (installment_frequency IN ('weekly', 'biweekly', 'monthly', 'yearly'));

-- 2. Actualizar el trigger de sincronización Precisión ControlaT para usar start_date
-- Si no hay start_date, se usa created_at como fallback
CREATE OR REPLACE FUNCTION public.fn_sync_debt_creation_to_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_transaction_id UUID;
    v_tx_type TEXT;
    v_tx_desc TEXT;
    v_tx_category_id UUID;
    v_target_account_id UUID;
BEGIN
    -- Solo sincronizar si auto_create_transaction es true y no hay transacción vinculada ya
    IF NEW.auto_create_transaction = true AND NEW.linked_transaction_id IS NULL THEN
        -- Determinar tipo de transacción basado en el tipo de deuda
        IF NEW.type = 'receivable' THEN
            v_tx_type := 'expense';
            -- Lógica Precisión ControlaT: Priorizar Propósito > Notas > Persona
            IF NEW.purpose IS NOT NULL AND NEW.purpose <> '' THEN
                -- Traducción Automática de IDs de Propósito
                v_tx_desc := CASE 
                    WHEN NEW.purpose = 'education' THEN 'Educación'
                    WHEN NEW.purpose = 'investment' THEN 'Inversión'
                    WHEN NEW.purpose = 'emergency' THEN 'Emergencia'
                    WHEN NEW.purpose = 'consumo' THEN 'Consumo'
                    WHEN NEW.purpose = 'refinance' THEN 'Refinanciamiento'
                    WHEN NEW.purpose = 'operational' THEN 'Gasto Operativo'
                    ELSE NEW.purpose 
                END;
            ELSIF NEW.description IS NOT NULL AND NEW.description <> '' THEN
                v_tx_desc := NEW.description;
            ELSE
                v_tx_desc := 'Préstamo a ' || NEW.person;
            END IF;
        ELSE
            v_tx_type := 'income';
            -- Lógica Precisión ControlaT: Priorizar Propósito > Notas > Persona
            IF NEW.purpose IS NOT NULL AND NEW.purpose <> '' THEN
                -- Traducción Automática de IDs de Propósito
                v_tx_desc := CASE 
                    WHEN NEW.purpose = 'education' THEN 'Educación'
                    WHEN NEW.purpose = 'investment' THEN 'Inversión'
                    WHEN NEW.purpose = 'emergency' THEN 'Emergencia'
                    WHEN NEW.purpose = 'consumo' THEN 'Consumo'
                    WHEN NEW.purpose = 'refinance' THEN 'Refinanciamiento'
                    WHEN NEW.purpose = 'operational' THEN 'Gasto Operativo'
                    ELSE NEW.purpose 
                END;
            ELSIF NEW.description IS NOT NULL AND NEW.description <> '' THEN
                v_tx_desc := NEW.description;
            ELSE
                v_tx_desc := 'Préstamo de ' || NEW.person;
            END IF;
        END IF;

        -- CASO ESPECIAL: Auto-préstamo / Traspaso
        IF NEW.person ILIKE '%ahorro%' OR NEW.person ILIKE '%propia%' OR NEW.person ILIKE '%cuenta%' THEN
            v_tx_desc := 'Traspaso: ' || NEW.person;
        END IF;

        -- Si el usuario puso notas manuales, esas mandan sobre la lógica automática
        IF NEW.description IS NOT NULL AND NEW.description <> '' THEN
            v_tx_desc := NEW.description;
        END IF;

        -- Buscar categoría de préstamos
        SELECT id INTO v_tx_category_id FROM public.categories 
        WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos') 
        LIMIT 1;

        -- Determinar cuenta destino/origen (Obligatorio en el Motor de Precisión)
        v_target_account_id := COALESCE(
            NEW.account_id, 
            (SELECT id FROM public.accounts WHERE user_id = NEW.user_id AND is_active = true ORDER BY created_at ASC LIMIT 1)
        );

        -- Crear la transacción vinculada (USANDO start_date si está disponible)
        INSERT INTO public.transactions (
            user_id, 
            account_id, 
            amount, 
            date, 
            type, 
            description, 
            category_id, 
            currency, 
            exchange_rate
        ) VALUES (
            NEW.user_id, 
            v_target_account_id,
            NEW.total_amount, 
            COALESCE(NEW.start_date, NEW.created_at::date), 
            v_tx_type, 
            COALESCE(NEW.description, v_tx_desc), 
            v_tx_category_id,
            COALESCE(NEW.currency, 'PEN'),
            COALESCE(NEW.exchange_rate, 1)
        )
        RETURNING id INTO v_transaction_id;

        -- Vincular la transacción a la deuda
        NEW.linked_transaction_id := v_transaction_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Comentarios de Auditoría
COMMENT ON COLUMN public.debts.start_date IS 'Fecha en que se originó la deuda o se entregó el dinero';
COMMENT ON COLUMN public.debts.installment_count IS 'Número total de cuotas pactadas para el pago';
COMMENT ON COLUMN public.debts.installment_frequency IS 'Frecuencia de pago de las cuotas (mensual por defecto)';

-- 4. Re-aplicar el trigger para asegurar la vinculación con la nueva lógica
DROP TRIGGER IF EXISTS tr_sync_debt_creation ON public.debts;
CREATE TRIGGER tr_sync_debt_creation
    BEFORE INSERT ON public.debts
    FOR EACH ROW
    WHEN (NEW.auto_create_transaction = true)
    EXECUTE FUNCTION public.fn_sync_debt_creation_to_transaction();
