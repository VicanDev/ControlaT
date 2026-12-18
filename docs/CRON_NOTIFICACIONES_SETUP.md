# Configuración de send-notifications (cron + Supabase)

Guía para que las notificaciones push se ejecuten correctamente vía cron-job.org.

## Resumen

- **Supabase** tiene `verify_jwt = false` en `supabase/config.toml` para que la petición llegue a nuestra función.
- **Nuestra función** valida el header `Authorization: Bearer <CRON_SECRET>`.
- **cron-job.org** envía ese header con el mismo valor que `CRON_SECRET` en Supabase Secrets.

---

## 1. Supabase

### 1.1 Secrets (Edge Functions → Secrets)

| Secret | Descripción |
|--------|-------------|
| `CRON_SECRET` | Token compartido con cron-job.org. Ejemplo: `controlat-cron-2026-ABsd82h3jsKJI` |
| `ONESIGNAL_REST_API_KEY` | REST API Key de OneSignal (o `ONESIGNAL_REST_APIKEY`) |

### 1.2 Config persistente (`supabase/config.toml`)

```toml
[functions.send-notifications]
verify_jwt = false
```

Esto evita que Supabase rechace la petición antes de que llegue a nuestro código. **Importante:** sin esto, el gateway devuelve 401 antes de ejecutar la función.

### 1.3 Dashboard (opcional)

En **Edge Functions → send-notifications → Details**:
- **Verify JWT with legacy secret**: OFF (debe coincidir con `config.toml`)

---

## 2. cron-job.org

### 2.1 URL

```
https://iyynbbvlczbkbluwvycy.supabase.co/functions/v1/send-notifications
```

**Sin** parámetros en la URL (no usar `?cron_secret=...`).

### 2.2 Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer <CRON_SECRET>` |

Ejemplo: `Bearer controlat-cron-2026-ABsd82h3jsKJI`

- **No** usar `X-Cron-Secret` si `Authorization` funciona.
- El valor debe ser **exactamente** el mismo que `CRON_SECRET` en Supabase.

### 2.3 Método y horario

- **Método:** GET
- **Horario:** diario a las 8:00 (America/Lima) o según necesidad.

---

## 3. Checklist de verificación

- [ ] `supabase/config.toml` existe con `verify_jwt = false` para `send-notifications`
- [ ] `CRON_SECRET` en Supabase Secrets coincide con el valor en cron-job.org
- [ ] cron-job.org usa header `Authorization: Bearer <valor>` (sin query params)
- [ ] URL en cron-job sin `?cron_secret=...`
- [ ] Tras deploy, el toggle "Verify JWT" en Dashboard debe estar OFF (persiste por config.toml)

---

## 4. Si sigue fallando

1. **401 antes de llegar a la función** (`execution_id: null`):
   - Revisar que `config.toml` tenga `verify_jwt = false`
   - Volver a deployar: `supabase functions deploy send-notifications`
   - Comprobar en Dashboard que el toggle esté OFF

2. **401 con `[Auth] CRON_SECRET mismatch`**:
   - El valor en cron-job no coincide con Supabase
   - Editar `CRON_SECRET` en Supabase y pegar el mismo valor que usa cron-job (o al revés)

3. **200 pero sin pushes**:
   - Revisar logs de OneSignal (`[OneSignal] Error` / `included_players: 0`)
   - Verificar `ONESIGNAL_REST_API_KEY` en Secrets
