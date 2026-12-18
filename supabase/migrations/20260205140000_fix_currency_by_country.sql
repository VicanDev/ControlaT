-- =====================================================
-- FIX V2: Intelligent currency detection for all users
-- Migration: 20260205140000_fix_currency_by_country.sql
-- 
-- PROBLEM: Previous migration detected currency from oldest
--          account, but many old accounts defaulted to PEN
--          even for users in Mexico, Colombia, etc.
--
-- SOLUTION: Use profiles.country (if set) to map to 
--           correct currency, then fallback to account detection.
-- =====================================================

DO $$
DECLARE
    user_record RECORD;
    smart_currency TEXT;
    updated_count INTEGER := 0;
BEGIN
    RAISE NOTICE '🔧 Starting SMART currency detection...';

    -- Loop through all users
    FOR user_record IN 
        SELECT 
            p.id, 
            p.full_name, 
            p.email,
            p.country,
            p.currency as current_currency,
            (SELECT currency FROM public.accounts WHERE user_id = p.id ORDER BY created_at ASC LIMIT 1) as oldest_account_currency
        FROM public.profiles p
    LOOP
        smart_currency := NULL;

        -- PRIORITY 1: Use country to determine currency
        IF user_record.country IS NOT NULL THEN
            smart_currency := CASE user_record.country
                WHEN 'PE' THEN 'PEN'  -- Peru → Soles
                WHEN 'MX' THEN 'MXN'  -- México → Pesos
                WHEN 'CO' THEN 'COP'  -- Colombia → Pesos
                WHEN 'CL' THEN 'CLP'  -- Chile → Pesos
                WHEN 'AR' THEN 'ARS'  -- Argentina → Pesos
                WHEN 'US' THEN 'USD'  -- USA → Dólares
                WHEN 'EC' THEN 'USD'  -- Ecuador → Dólares
                WHEN 'BR' THEN 'BRL'  -- Brasil → Reales
                WHEN 'UY' THEN 'UYU'  -- Uruguay → Pesos
                WHEN 'PY' THEN 'PYG'  -- Paraguay → Guaraníes
                WHEN 'BO' THEN 'BOB'  -- Bolivia → Bolivianos
                WHEN 'VE' THEN 'USD'  -- Venezuela → Dólares (por crisis)
                WHEN 'GT' THEN 'GTQ'  -- Guatemala → Quetzales
                WHEN 'HN' THEN 'HNL'  -- Honduras → Lempiras
                WHEN 'NI' THEN 'NIO'  -- Nicaragua → Córdobas
                WHEN 'CR' THEN 'CRC'  -- Costa Rica → Colones
                WHEN 'DO' THEN 'DOP'  -- Rep. Dominicana → Pesos
                ELSE NULL
            END;
            
            IF smart_currency IS NOT NULL THEN
                RAISE NOTICE '  ✓ User % → Country: % → Currency: %', 
                    COALESCE(user_record.email, user_record.id::TEXT),
                    user_record.country,
                    smart_currency;
            END IF;
        END IF;

        -- PRIORITY 2: If no country, try oldest account
        IF smart_currency IS NULL AND user_record.oldest_account_currency IS NOT NULL THEN
            smart_currency := user_record.oldest_account_currency;
            RAISE NOTICE '  → User % → Using oldest account currency: %',
                COALESCE(user_record.email, user_record.id::TEXT),
                smart_currency;
        END IF;

        -- PRIORITY 3: Fallback to PEN (default for Latin America)
        IF smart_currency IS NULL THEN
            smart_currency := 'PEN';
            RAISE NOTICE '  ⚠ User % → No data, defaulting to PEN',
                COALESCE(user_record.email, user_record.id::TEXT);
        END IF;

        -- Update if currency is different
        IF user_record.current_currency IS DISTINCT FROM smart_currency THEN
            UPDATE public.profiles
            SET currency = smart_currency
            WHERE id = user_record.id;
            
            updated_count := updated_count + 1;
            RAISE NOTICE '  ✅ UPDATED: % → % to %', 
                COALESCE(user_record.email, 'ID: ' || user_record.id::TEXT),
                COALESCE(user_record.current_currency, 'NULL'),
                smart_currency;
        END IF;
    END LOOP;

    RAISE NOTICE '';
    RAISE NOTICE '🎉 Smart migration complete!';
    RAISE NOTICE '   - Total users updated: %', updated_count;
END $$;

-- Verify results
SELECT 
    country,
    currency,
    COUNT(*) as user_count
FROM public.profiles
WHERE currency IS NOT NULL
GROUP BY country, currency
ORDER BY country, currency;
