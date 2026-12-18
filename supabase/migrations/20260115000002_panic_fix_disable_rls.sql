-- ==========================================================
-- EMERGENCY FIX: Disable RLS on profiles
-- Reason: The previous migration ENABLED RLS on the 'profiles' table.
-- Since there were no pre-existing policies for Admins or Public access,
-- this effectively hid all data from the Admin Panel.
-- Disabling RLS restores the previous behavior where the Admin Panel could see all users.
-- ==========================================================

ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- Drop the policies we attempted to create, just to clean up
DROP POLICY IF EXISTS "Joint account members can view each other" ON profiles;
