-- =====================================================
-- RESTRICT INVITATIONS TO ACCOUNT OWNERS ONLY
-- Solo los dueños de cuenta pueden invitar miembros
-- =====================================================

-- Drop old policy if exists
DROP POLICY IF EXISTS "Users can create invitations" ON invitations;

-- Create new policy: Only account owners can create invitations
-- Account owners are users who are NOT members of any other account
CREATE POLICY "Only account owners can create invitations"
  ON invitations FOR INSERT
  WITH CHECK (
    -- El usuario NO debe ser miembro de ninguna cuenta
    -- (los miembros no pueden invitar)
    NOT EXISTS (
      SELECT 1 FROM account_members
      WHERE member_user_id = auth.uid()
      AND status = 'active'
    )
  );

-- Add comment
COMMENT ON POLICY "Only account owners can create invitations" ON invitations IS 
'Restricts invitation creation to account owners only. Members of shared accounts cannot create invitations.';
