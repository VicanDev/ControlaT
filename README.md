# ControlaT

ControlaT es una aplicación de finanzas personales para registrar ingresos y gastos, organizar cuentas y consultar información financiera. El proyecto incluye una aplicación web progresiva y una aplicación Android nativa.

- Web: [controla-t.vercel.app](https://controla-t.vercel.app)
- Android: [ControlaT en Google Play](https://play.google.com/store/apps/details?id=lat.contro.app)

<img src="playstore_screenshot_actualizada.png" alt="Presentación de ControlaT para Android" width="280">

## Funcionalidades

- Registro de movimientos y cuentas en distintas monedas.
- Presupuestos, deudas, metas de ahorro y suscripciones.
- Paneles, gráficos y exportación de datos en PDF y hojas de cálculo.
- Cuentas compartidas e invitaciones.
- Asistencia con IA e integraciones opcionales de notificaciones y Google Sheets.

Algunas integraciones requieren configurar servicios externos y pueden depender de la plataforma o del plan de la cuenta.

## Tecnologías

| Área | Tecnologías |
| --- | --- |
| Web | React, TypeScript, Vite, Tailwind CSS, TanStack Query y PWA |
| Android | Kotlin, Jetpack Compose, Hilt y Room |
| Backend | Supabase: PostgreSQL, autenticación y Edge Functions |
| Integraciones | Gemini, Google Sheets y notificaciones |

## Organización del código

```text
src/                 Aplicación web
app/                 Aplicación Android nativa
supabase/            Migraciones, funciones y configuración del backend
public/              Recursos públicos y artículos del blog
scripts/             Utilidades de compilación y mantenimiento
```

## Desarrollo web

Requisitos: Node.js y pnpm. Necesitas un proyecto Supabase propio para usar autenticación y datos.

```bash
pnpm install
```

Copia `.env.example` a `.env` y configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con los valores públicos de tu proyecto. Las variables `VITE_` se incluyen en el código enviado al navegador: nunca coloques en ellas claves de servicio ni credenciales privadas.

```bash
pnpm dev
pnpm build
pnpm test
```

Las funciones de IA y otras integraciones de servidor requieren su propia configuración en Supabase. No es necesario incluir una clave privada de IA en la aplicación web.

La sincronización automática con Google Sheets necesita `GOOGLE_SHEETS_CLIENT_ID` y `GOOGLE_SHEETS_CLIENT_SECRET` como secretos de las funciones. También requiere un secreto aleatorio compartido entre `INTERNAL_SYNC_SECRET` en las funciones y `controlat_internal_sync_secret` en Supabase Vault. La migración de sincronización comprueba que el secreto exista antes de aplicarse. No utilices credenciales del proyecto de producción para una instalación de prueba.

## Desarrollo Android

La aplicación publicada se encuentra en `app/` y utiliza Gradle y Android Studio. Las propiedades locales del proyecto Supabase y de Google se configuran en `local.properties`, que no se versiona. La compilación de prueba puede ejecutarse desde la raíz:

Antes de compilar, descarga `google-services.json` desde tu propio proyecto Firebase y colócalo en `app/`. Este archivo se mantiene fuera de la copia de portafolio.

```bash
./gradlew :app:assembleDebug
```

El archivo de firma y sus contraseñas deben mantenerse fuera del repositorio.

## Licencia

Proyecto personal de portafolio. Todos los derechos reservados; consulta al autor antes de reutilizar o redistribuir el código.
