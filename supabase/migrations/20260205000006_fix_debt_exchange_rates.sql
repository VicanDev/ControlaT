-- =====================================================
-- CONTROLAT - FIX EXISTING DEBT EXCHANGE RATES
-- Migration: 20260205000006_fix_debt_exchange_rates.sql
-- Purpose: Update exchange_rate values from PEN-based to USD-based
-- =====================================================

-- This script fixes exchange_rate values in existing debts
-- OLD system: exchange_rate was "how many PEN = 1 unit of currency"
-- NEW system: exchange_rate is "how many USD = 1 unit of currency"

DO $$
DECLARE
    debt_record RECORD;
    old_rate NUMERIC;
    new_rate NUMERIC;
BEGIN
    RAISE NOTICE 'Starting debt exchange_rate migration...';
    
    -- Iterate through all debts and fix their exchange_rate
    FOR debt_record IN 
        SELECT id, currency, exchange_rate, total_amount 
        FROM public.debts
    LOOP
        old_rate := debt_record.exchange_rate;
        
        -- Map currency to new USD-based rate
        CASE debt_record.currency
            WHEN 'USD' THEN new_rate := 1.000;
            WHEN 'PEN' THEN new_rate := 0.267;
            WHEN 'EUR' THEN new_rate := 1.094;
            WHEN 'MXN' THEN new_rate := 0.059;
            WHEN 'COP' THEN new_rate := 0.00025;
            WHEN 'CLP' THEN new_rate := 0.0010;
            WHEN 'ARS' THEN new_rate := 0.0011;
            WHEN 'BRL' THEN new_rate := 0.171;
            WHEN 'BOB' THEN new_rate := 0.145;
            WHEN 'GTQ' THEN new_rate := 0.128;
            WHEN 'HNL' THEN new_rate := 0.040;
            WHEN 'NIO' THEN new_rate := 0.027;
            WHEN 'CRC' THEN new_rate := 0.0020;
            WHEN 'DOP' THEN new_rate := 0.017;
            WHEN 'UYU' THEN new_rate := 0.025;
            WHEN 'PYG' THEN new_rate := 0.00013;
            WHEN 'GBP' THEN new_rate := 1.273;
            WHEN 'CAD' THEN new_rate := 0.714;
            WHEN 'JPY' THEN new_rate := 0.0067;
            WHEN 'CHF' THEN new_rate := 1.130;
            WHEN 'CNY' THEN new_rate := 0.138;
            WHEN 'AUD' THEN new_rate := 0.635;
            ELSE new_rate := 1.000; -- Default to USD if unknown
        END CASE;
        
        -- Update the debt with correct exchange_rate
        UPDATE public.debts 
        SET exchange_rate = new_rate
        WHERE id = debt_record.id;
        
        RAISE NOTICE 'Updated debt ID % (%) from rate % to %', 
            debt_record.id, debt_record.currency, old_rate, new_rate;
    END LOOP;
    
    RAISE NOTICE 'Debt exchange_rate migration completed!';
END $$;

-- Verify the update
DO $$
DECLARE
    debt_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO debt_count FROM public.debts;
    RAISE NOTICE 'Total debts updated: %', debt_count;
END $$;

COMMENT ON TABLE public.debts IS 
'Exchange rates updated to USD-based system on 2026-02-05. Old PEN-based rates have been converted.';
