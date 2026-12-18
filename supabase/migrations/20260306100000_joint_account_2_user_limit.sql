-- =====================================================
-- Límite de 2 usuarios para Cuenta Mancomunada (account_members)
-- Personal = 1 usuario | Familiar = 2 usuarios (propietario + 1 miembro)
-- =====================================================

-- Función: validar límite al crear invitación
-- Cuenta: inviter_id = account_owner_id, miembros en account_members
CREATE OR REPLACE FUNCTION check_invitation_limit_account_members()
RETURNS TRIGGER AS $$
DECLARE
  total_members INT;
  pending_invitations INT;
BEGIN
  -- Miembros activos del propietario (account_owner_id = inviter)
  SELECT COUNT(*) INTO total_members
  FROM public.account_members
  WHERE account_owner_id = NEW.inviter_id
  AND status = 'active';

  -- Invitaciones pendientes
  SELECT COUNT(*) INTO pending_invitations
  FROM public.invitations
  WHERE inviter_id = NEW.inviter_id
  AND status = 'pending';

  -- Límite: 1 miembro (propietario + 1 = 2 usuarios total)
  IF (total_members + pending_invitations) >= 1 THEN
    RAISE EXCEPTION 'Tu Cuenta Mancomunada ya tiene el máximo de 2 usuarios. No puedes invitar a más personas.'
      USING HINT = 'El plan Familiar soporta solo 2 usuarios (tú + 1 miembro).';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función: validar límite al agregar miembro
CREATE OR REPLACE FUNCTION check_member_limit_account_members()
RETURNS TRIGGER AS $$
DECLARE
  member_count INT;
BEGIN
  SELECT COUNT(*) INTO member_count
  FROM public.account_members
  WHERE account_owner_id = NEW.account_owner_id
  AND status = 'active';

  IF member_count >= 1 THEN
    RAISE EXCEPTION 'Tu Cuenta Mancomunada ya tiene el máximo de 2 usuarios.'
      USING HINT = 'El plan Familiar soporta solo 2 usuarios (propietario + 1 miembro).';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger en invitations
DROP TRIGGER IF EXISTS enforce_invitation_limit ON public.invitations;
CREATE TRIGGER enforce_invitation_limit
  BEFORE INSERT ON public.invitations
  FOR EACH ROW
  EXECUTE FUNCTION check_invitation_limit_account_members();

-- Trigger en account_members
DROP TRIGGER IF EXISTS enforce_member_limit_account_members ON public.account_members;
CREATE TRIGGER enforce_member_limit_account_members
  BEFORE INSERT ON public.account_members
  FOR EACH ROW
  EXECUTE FUNCTION check_member_limit_account_members();

COMMENT ON FUNCTION check_invitation_limit_account_members() IS 'Límite 2 usuarios: valida antes de crear invitación';
COMMENT ON FUNCTION check_member_limit_account_members() IS 'Límite 2 usuarios: valida antes de agregar miembro';
