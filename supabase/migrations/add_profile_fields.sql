-- Add Profile Fields
alter table profiles 
add column if not exists full_name text,
add column if not exists currency text default 'PEN',
add column if not exists savings_goal numeric default 0,
add column if not exists occupation text;

-- Policy Update (Ensure users can update their own profile)
-- (Normally Supabase sets this up, but good to double check via dashboard if issues arise)
