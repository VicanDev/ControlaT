-- =====================================================
-- FIX: Set primary currency for ALL existing users
-- Migration: 20260205130000_fix_existing_users_currency.sql
-- 
-- PROBLEM: Users who onboarded before the Onboarding.tsx fix
--          have profiles.currency = NULL, causing everything 
--          to default to PEN.
--
-- SOLUTION: Auto-detect each user's intended currency from
--           their oldest account (usually "Efectivo" from onboarding)
--           and update profiles.currency accordingly.
-- =====================================================

DO $$
DECLARE
    user_record RECORD;
    detected_currency TEXT;
    updated_count INTEGER := 0;
BEGIN
    RAISE NOTICE 'Starting currency detection for existing users...';

    -- Loop through all users who have NULL currency
    FOR user_record IN 
        SELECT id, full_name, email
        FROM public.profiles
        WHERE currency IS NULL
    LOOP
        -- Try to detect currency from user's oldest account
        SELECT currency INTO detected_currency
        FROM public.accounts
        WHERE user_id = user_record.id
        ORDER BY created_at ASC
        LIMIT 1;

        -- If user has no accounts, try to detect from transactions
        IF detected_currency IS NULL THEN
            SELECT currency INTO detected_currency
            FROM public.transactions
            WHERE user_id = user_record.id
              AND currency IS NOT NULL
            ORDER BY date ASC
            LIMIT 1;
        END IF;

        -- If user has no transactions, try debts
        IF detected_currency IS NULL THEN
            SELECT currency INTO detected_currency
            FROM public.debts
            WHERE user_id = user_record.id
              AND currency IS NOT NULL
            ORDER BY created_at ASC
            LIMIT 1;
        END IF;

        -- Default to PEN if absolutely nothing found
        IF detected_currency IS NULL THEN
            detected_currency := 'PEN';
        END IF;

        -- Update user's profile with detected currency
        UPDATE public.profiles
        SET currency = detected_currency
        WHERE id = user_record.id;

        updated_count := updated_count + 1;

        RAISE NOTICE 'User % (%) → Currency set to: %', 
            COALESCE(user_record.full_name, 'Unknown'), 
            COALESCE(user_record.email, user_record.id::TEXT),
            detected_currency;
    END LOOP;

    RAISE NOTICE '✅ Migration complete. Updated % users.', updated_count;
END $$;

-- Verify results
DO $$
DECLARE
    null_count INTEGER;
    total_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count FROM public.profiles WHERE currency IS NULL;
    SELECT COUNT(*) INTO total_count FROM public.profiles;
    
    RAISE NOTICE '📊 Final Status:';
    RAISE NOTICE '   - Total users: %', total_count;
    RAISE NOTICE '   - Users with currency set: %', (total_count - null_count);
    RAISE NOTICE '   - Users still NULL: %', null_count;
    
    IF null_count > 0 THEN
        RAISE WARNING '⚠️  Some users still have NULL currency (likely brand new accounts without any data)';
    ELSE
        RAISE NOTICE '🎉 All users now have a primary currency!';
    END IF;
END $$;

-- Add helpful comment
COMMENT ON COLUMN public.profiles.currency IS 
'User primary currency for consolidated reports and projections. Auto-detected from oldest account. Does NOT change individual account currencies.';
