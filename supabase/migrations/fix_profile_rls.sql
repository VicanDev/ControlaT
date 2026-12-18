-- 1. Enable RLS (Safety first)
alter table public.profiles enable row level security;

-- 2. Allow viewing any profile (Public)
create policy "Public profiles are viewable by everyone."
on profiles for select
using ( true );

-- 3. Allow inserting YOUR OWN profile (Critical for new/migrated users)
create policy "Users can insert their own profile."
on profiles for insert
with check ( auth.uid() = id );

-- 4. Allow updating YOUR OWN profile
create policy "Users can update own profile."
on profiles for update
using ( auth.uid() = id );
