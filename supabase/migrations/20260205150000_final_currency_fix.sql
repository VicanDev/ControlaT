-- =====================================================
-- FINAL FIX: Currency detection using FIRST ACCOUNT
-- Migration: 20260205150000_final_currency_fix.sql
-- 
-- STRATEGY: Use the currency of the user's FIRST account
--           (created during onboarding) as the source of truth.
--           Ignore country field as it may be inconsistent.
--
-- This is the DEFINITIVE solution for all users.
-- =====================================================

DO $$
DECLARE
    user_record RECORD;
    correct_currency TEXT;
    updated_count INTEGER := 0;
    skipped_count INTEGER := 0;
BEGIN
    RAISE NOTICE '🚀 Starting FINAL currency fix for ALL users...';
    RAISE NOTICE '';

    -- Process all users
    FOR user_record IN 
        SELECT 
            p.id,
            p.email,
            p.full_name,
            p.currency as current_currency,
            (SELECT a.currency 
             FROM public.accounts a 
             WHERE a.user_id = p.id 
             ORDER BY a.created_at ASC 
             LIMIT 1) as first_account_currency
        FROM public.profiles p
        ORDER BY p.created_at ASC
    LOOP
        correct_currency := NULL;

        -- Use FIRST account's currency (created during onboarding)
        IF user_record.first_account_currency IS NOT NULL THEN
            correct_currency := user_record.first_account_currency;
        ELSE
            -- If user has NO accounts yet, default to PEN
            correct_currency := 'PEN';
            RAISE NOTICE '  ℹ️  User % has no accounts, defaulting to PEN',
                COALESCE(user_record.email, 'ID: ' || user_record.id::TEXT);
        END IF;

        -- Update ONLY if currency is different
        IF user_record.current_currency IS DISTINCT FROM correct_currency THEN
            UPDATE public.profiles
            SET currency = correct_currency
            WHERE id = user_record.id;
            
            updated_count := updated_count + 1;
            RAISE NOTICE '  ✅ FIXED: % | % → %', 
                COALESCE(user_record.email, 'ID: ' || user_record.id::TEXT),
                COALESCE(user_record.current_currency, 'NULL'),
                correct_currency;
        ELSE
            skipped_count := skipped_count + 1;
        END IF;
    END LOOP;

    RAISE NOTICE '';
    RAISE NOTICE '═══════════════════════════════════════════════════════';
    RAISE NOTICE '🎉 FINAL CURRENCY FIX COMPLETE!';
    RAISE NOTICE '   ✅ Users updated: %', updated_count;
    RAISE NOTICE '   ⏭️  Users skipped (already correct): %', skipped_count;
    RAISE NOTICE '═══════════════════════════════════════════════════════';
    RAISE NOTICE '';
    RAISE NOTICE '📊 Running verification query...';
END $$;

-- Verification: Show currency distribution
SELECT 
    currency,
    COUNT(*) as user_count
FROM public.profiles
WHERE currency IS NOT NULL
GROUP BY currency
ORDER BY user_count DESC;
