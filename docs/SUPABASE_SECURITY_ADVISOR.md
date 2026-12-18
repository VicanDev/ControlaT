# Supabase Security Advisor – ControlaT

## Cómo ver los 2 errores exactos

1. Entra en [Supabase Dashboard](https://supabase.com/dashboard).
2. Selecciona el proyecto **TrackerGastos** (ID: `iyynbbvlczbkbluwvycy`).
3. En el menú izquierdo: **Database** → **Advisors** (o **Reports** / **Security Advisor**, según la versión).
4. Abre el informe del **15 Mar 2026** y revisa los **2 errores** con su código (ej. 0008, 0013).

## Qué hemos corregido en código

- **`public.referral_rewards`** y **`public.referral_reward_claims`**: RLS desactivado (error *RLS Disabled in Public*).  
  Migración **`20260318000001_rls_referral_rewards_and_claims.sql`**:
  - **referral_rewards**: RLS activado; política de solo lectura para `authenticated` (catálogo de premios).
  - **referral_reward_claims**: RLS activado; el usuario solo puede `SELECT` e `INSERT` sus propios reclamos (`user_id = auth.uid()`).

- **`account_snapshots`**: tenía RLS activado pero sin políticas.  
  Migración **`20260318000000_fix_account_snapshots_rls_policy.sql`** (por si el Advisor lo marcaba en otro proyecto o en un primer análisis).

## Después de aplicar la migración

1. Ejecuta las migraciones en tu proyecto:
   ```bash
   supabase db push
   ```
   o aplica solo esta migración desde el SQL Editor de Supabase si lo prefieres.

2. Vuelve a **Security Advisor** y lanza de nuevo el análisis para comprobar que ese error desaparece.

3. Si el informe sigue mostrando **un segundo error**, copia el mensaje y el código (ej. 0013, 0024) y con eso se puede preparar la corrección concreta (otra tabla sin RLS, política demasiado permisiva, storage, etc.).

## Referencia rápida de códigos típicos

| Código | Significado |
|--------|-------------|
| **0008** | RLS activado pero sin políticas (acceso denegado por defecto o mal configurado). |
| **0013** | Tabla en `public` con RLS desactivado (datos accesibles con la anon key). |
| **0024** | Política RLS demasiado permisiva. |
| **0002** | Usuarios de auth expuestos (p. ej. vista/API que devuelve datos de auth.users). |

Si compartes el texto exacto de los 2 avisos del Advisor, se puede cerrar el otro punto también.
