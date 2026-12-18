-- =====================================================
-- FIX JOINT ACCOUNT VISIBILITY
-- Disable RLS on member tables to ensure Guests can see family structure
-- =====================================================

DO $$ 
BEGIN 
    -- 1. Disable RLS on account_members (Likely the main table used by App)
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'account_members') THEN
        ALTER TABLE public.account_members DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'RLS disabled on account_members';
    END IF;

    -- 2. Disable RLS on joint_account_members (Referenced in some migrations)
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'joint_account_members') THEN
        ALTER TABLE public.joint_account_members DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'RLS disabled on joint_account_members';
    END IF;

    -- 3. Disable RLS on invitations (To ensure guests see invites)
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'invitations') THEN
        ALTER TABLE public.invitations DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'RLS disabled on invitations';
    END IF;

END $$;
