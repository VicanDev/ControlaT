-- =====================================================
-- ENFORCE 2-USER LIMIT - DATABASE TRIGGER
-- Bulletproof enforcement at database level
-- =====================================================

-- 1. Function to check member limit
CREATE OR REPLACE FUNCTION check_member_limit()
RETURNS TRIGGER AS $$
DECLARE
  member_count INT;
  owner_email TEXT;
BEGIN
  -- Count existing members for this user_id (owner)
  SELECT COUNT(*) INTO member_count
  FROM joint_account_members
  WHERE user_id = NEW.user_id;
  
  -- Enforce 2-member limit (owner + 1 member = 2 total)
  IF member_count >= 2 THEN
    -- Get owner email for better error message
    SELECT email INTO owner_email
    FROM auth.users
    WHERE id = NEW.user_id;
    
    RAISE EXCEPTION 'Límite alcanzado: La cuenta de % ya tiene 2 miembros. No es posible agregar más.', owner_email
      USING HINT = 'Actualiza a Premium para más miembros (próximamente)';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Drop trigger if exists (to avoid conflicts)
DROP TRIGGER IF EXISTS enforce_member_limit ON joint_account_members;

-- 3. Create trigger before insert
CREATE TRIGGER enforce_member_limit
  BEFORE INSERT ON joint_account_members
  FOR EACH ROW
  EXECUTE FUNCTION check_member_limit();

-- 4. Add index for performance
CREATE INDEX IF NOT EXISTS idx_joint_account_members_user_id 
ON joint_account_members(user_id);

-- 5. Verification query (optional, run after migration)
-- SELECT user_id, COUNT(*) as member_count
-- FROM joint_account_members
-- GROUP BY user_id
-- HAVING COUNT(*) > 2;

-- Migration complete
COMMENT ON FUNCTION check_member_limit() IS 'Enforces 2-member limit per user account';
COMMENT ON TRIGGER enforce_member_limit ON joint_account_members IS 'Validates member count before insert';
