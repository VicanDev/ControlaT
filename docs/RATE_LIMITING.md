# ⚡ Supabase Rate Limiting - Guía de Configuración (OWASP Top 10)

## 📋 ¿Qué es Rate Limiting y por qué es crítico?

Rate Limiting controla cuántas peticiones puede realizar una IP o usuario en un periodo de tiempo, previniendo directamente:
- **Ataques de fuerza bruta** contra contraseñas (`/auth/v1/token`)
- **Spam y saturación de correos** en recuperación de contraseña y registro (`/auth/v1/recover`, `/auth/v1/signup`)
- **Agotamiento de cuotas y DoS** (Denial of Service) en la base de datos
- **Abuso de endpoints de IA y funciones serverless**

---

## 🚀 Cómo Configurar en Supabase (Paso a Paso)

### 1. Rate Limits de Autenticación (Supabase Dashboard)

1. Ingresa a [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. Selecciona tu proyecto **ControlaT**
3. En el menú lateral izquierdo, ve a **Authentication** (Ícono de candado / usuarios) → **Rate Limits** (o **Configuration** → **Rate Limits**)
4. Configura los siguientes umbrales recomendados:

| Parámetro / Endpoint | Límite Recomendado | Propósito OWASP |
|---|---|---|
| **Email Sign In / Token** | 10 intentos / minuto por IP | Mitigación de fuerza bruta en contraseñas |
| **Email Sign Up (Registros)** | 5 registros / hora por IP | Previene creación masiva de cuentas fantasma |
| **Password Recovery (Forgot Password)** | 3 solicitudes / hora por IP | Evita spam de emails y saturación de SMTP |
| **Anonymous sign-ins / OTP** | 5 intentos / minuto | Previene abuso de verificación |

> [!TIP]
> Si tu proyecto usa el servidor SMTP por defecto de Supabase, existe un límite global de 30 correos por hora. Configurar Custom SMTP (ej. Resend o SendGrid) en **Authentication** → **Email Templates** / **SMTP Settings** previene que atacantes agoten la cuota de emails legítimos.

---

### 2. Rate Limits de API y Base de Datos (Edge Functions & REST)

1. En el menú lateral, ve a **Project Settings** (⚙️) → **API** o **Network Configuration**.
2. Verifica que **Custom Rate Limits** o **DDoS Protection** esté activo.
3. Para la Edge Function `/functions/v1/gemini`, la verificación JWT + Anon Key ya filtra peticiones sin cabecera de autenticación.

---

## 🛡️ Protecciones Client-Side (Ya Implementadas en ControlaT)

- `ForgotPassword.tsx` → Cooldown visual y bloqueo de envío repetitivo (60s).
- `Register.tsx` → Validación estricta con Zod, detección de correos temporales desechables y bloqueo de envíos concurrentes (`loading` state).
- `Login.tsx` → Manejo de backoff y registro seguro de auditoría (`securityLogger.logLoginFailure`).
- AI Orchestrator → Cache local de 24 horas y cuota máxima diaria para llamadas de insights.

---

## ✅ Checklist de Validación

- [ ] Rate limits de Auth verificados en Supabase Dashboard.
- [ ] Límite de Password Recovery configurado (3-5 req/hora).
- [ ] Límite de Login configurado (10-15 req/min).
- [ ] Verificación de alertas de seguridad activas en Supabase.

---

**Costo**: $0 (incluido en Supabase)  
**Impacto en Usuarios Legítimos**: Ninguno  
**Documentación oficial**: [Supabase Rate Limiting Docs](https://supabase.com/docs/guides/auth/rate-limiting)

