# Auditoría C1/C3: RPCs y RLS — Estado del Plan

## RPCs utilizados en la app

| RPC | Archivo | Propósito | Seguridad |
|-----|---------|-----------|-----------|
| `admin_delete_user` | user.ts, admin.ts | Borrado seguro de usuario | Requiere rol admin / service_role |
| `delete_account_safely` | accounts.ts | Soft delete de cuenta + cascadas | RLS en tabla accounts |
| `get_smart_balance` | accounts.ts | Balance O(1) por snapshot | Filtra por account_id del usuario |
| `create_monthly_snapshot` | AdminDashboard | Snapshot mensual | Solo admin |
| `admin_get_user_stats` | admin.ts | Estadísticas admin | Solo admin |
| `increment_ai_quota` | gemini.ts | Contador de uso AI | Por user_id |
| `get_bank_grade_stats` | basicStats.ts | Estadísticas financieras | Por user_id / family |
| `track_event` | analytics.ts | Eventos de analytics | Anónimo o por user |
| `get_unified_finance_overview` | useFinanceOverview | Vista unificada finanzas | Por familyIds |

## Verificaciones en Supabase Dashboard

### RPCs (Database → Functions)

1. **admin_delete_user**, **admin_get_user_stats**, **admin_update_user_email**, **admin_update_user_password**, **get_admin_analytics_overview**: deben estar en `SECURITY DEFINER` y validar que el caller sea admin (p. ej. `auth.jwt() ->> 'role' = 'admin'` o tabla `admin_users`).
2. **delete_account_safely**: debe comprobar que el usuario sea dueño de la cuenta o tenga permiso.
3. **get_smart_balance**, **get_unified_finance_overview**, **get_bank_grade_stats**: deben filtrar por `user_id` o `family_ids` del JWT.
4. **increment_ai_quota**: debe asociar el incremento al `user_id` del JWT.

### RLS (Database → Tables)

Tablas críticas con RLS que deben estar activo:

- `transactions` — usuario solo ve las suyas + familia
- `accounts` — idem
- `debts`, `subscriptions`, `goals`, `events`, `budgets` — idem
- `invitations` — inviter o invitee según el caso
- `account_members` — dueño o miembro
- `profiles` — lectura propia, escritura propia
- `consents` — por user_id
- `security_events` — solo inserción (audit)
- `user_subscriptions` — por user_id

### Migraciones relevantes

- `20260204000001_security_hardening.sql`
- `20260115000000_fix_profile_rls.sql`, `fix_profile_rls.sql`
- `20250101000004_restrict_invitations_to_owners.sql`
- `20260115000003_fix_joint_account_visibility.sql`
- `20260206103000_account_deletion_logic.sql`

## Avance del plan

| Tarea | Estado |
|-------|--------|
| Reintentos en servicios críticos | ✅ Completado |
| Reintentos en flujos secundarios | ✅ Completado |
| C7 bulkCreateTransactions resiliente | ✅ Completado |
| C6 todayLocal / fechas | ✅ Completado |
| C1/C3 RPC/RLS | ⏳ Verificar en Supabase Dashboard las funciones y políticas listadas arriba |

## Pendiente (manual en Supabase)

1. Revisar cada RPC en **Database → Functions** y confirmar que usan `auth.uid()` o JWT para filtrar datos.
2. Revisar **Database → Tables → [tabla] → RLS** y confirmar que las políticas cubren todos los casos de acceso multi-usuario.
3. Activar Realtime en las tablas que lo necesiten (ya hecho para `transactions`).
