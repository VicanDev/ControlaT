# Migración UI Next — checklist maestro

Referencia única de rutas, estado y notas. Actualizar este archivo al completar cada pantalla.

**Flag:** `VITE_NEXT_UI=1` — habilita la capa Next **solo** si el cliente es **PWA instalada** (`display-mode: standalone`), **Android TWA** (referrer `android-app://` *o* `display-mode: fullscreen` en dispositivo táctil; hint en `sessionStorage` si hubo referrer), o query `simulate_pwa=true`. En **web normal** (pestaña del navegador en escritorio o móvil) se mantiene el layout y landing **clásicos**. Ver `docs/GUIA_PRUEBAS_MOVIL.md` para probar tabs en red local.

**Principios:** misma lógica de negocio; capa visual y navegación; reglas de oro (ligereza, Zod, multimoneda, multifecha, sin PII en logs).

---

## Shell y hosts globales

| Elemento | Estado | Notas |
|----------|--------|--------|
| `NextMobileShell` (tabs Inicio / Movs / Reportes / Más) | Hecho | `max-w-md` móvil-first; FAB fuera del flex del nav |
| Tab «Más» activo en rutas secundarias | Hecho | `isMoreTabActive` en shell (`/reports` tiene tab propio) |
| Hub `/mas` (`MoreNext`) | Hecho | Enlaces a módulos + ayuda |
| `GlobalTransactionModalHost` | Hecho | `ProtectedLayout` |
| `GlobalModalsHost` (Premium, referidos, transfer) | Hecho | Eventos ventana |
| `GlobalSyncReviewHost` | Hecho | |
| Layout ancho escritorio (breakpoint ≥ md) | Hecho | `max-w-md` → `md:max-w-2xl` → `lg:max-w-4xl`; rutas `/admin/*` sin tabs inferiores + `max-w-[min(100%,1600px)]` |

---

## Rutas con versión Next (`App.tsx`)

| Ruta | Componente Next | Estado |
|------|-----------------|--------|
| `/login` | `Login` + `variant="next"` vía `LoginNext` | Hecho |
| `/register` | `Register` + `variant="next"` vía `RegisterNext` | Hecho |
| `/forgot-password` | `ForgotPassword` + `variant="next"` vía `ForgotPasswordNext` | Hecho |
| `/update-password` | `UpdatePassword` + `variant="next"` vía `UpdatePasswordNext` | Hecho |
| `/auth/callback` | `AuthCallback` + `variant="next"` vía `AuthCallbackNext` | Hecho |
| `/onboarding` | `Onboarding` + `variant="next"` vía `OnboardingNext` | Hecho |
| `/legal/:docId` | `LegalDocument` + `variant="next"` vía `LegalDocumentNext` | Hecho |
| `/` | `Landing` + `variant="next"` vía `LandingNext` | Hecho |
| `/premium` | `PricingPage` + `variant="next"` vía `PricingNext` | Hecho |
| `/blog` | `Blog` + `variant="next"` vía `BlogNext` | Hecho |
| `/blog/:slug` | `BlogPost` + `variant="next"` vía `BlogPostNext` | Hecho |
| `/vista-general` | `VistaGeneralNext` | Hecho |
| `/mas` | `MoreNext` | Hecho |
| `/transactions` | `TransactionsNext` | Hecho |
| `/accounts` | `CuentasNext` | Hecho |
| `/reports` | `ReportsNext` | Hecho |
| `/profile` | `ProfileNextPage` | Hecho |
| `/help` | `HelpCenter` + `variant="next"` vía `HelpCenterNext` | Hecho |
| `/funciones-y-planes` | `FuncionesYPlanes` + `variant="next"` vía `FuncionesYPlanesNext` | Hecho |
| `/calendar` | `Calendar` + `variant="next"` vía `CalendarNext` | Hecho |
| `/debts` | `Debts` + `variant="next"` vía `DebtsNext` | Hecho |
| `/subscriptions` | `Subscriptions` + `variant="next"` vía `SubscriptionsNext` | Hecho |
| `/achievements` | `Achievements` + `variant="next"` vía `AchievementsNext` | Hecho |
| `/taxes` | `TaxCenter` + `variant="next"` vía `TaxCenterNext` | Hecho |
| `/events` | `Events` + `variant="next"` vía `EventsNext` | Hecho |
| `/shopping` | `ShoppingList` + `variant="next"` vía `ShoppingListNext` | Hecho |
| `/budgets` | `Budgets` + `variant="next"` vía `BudgetsNext` | Hecho |
| `/goals` | `Goals` + `variant="next"` vía `GoalsNext` | Hecho |
| `/recordatorios` | `Recordatorios` + `variant="next"` vía `RecordatoriosNext` | Hecho |
| `/joint-account` | `JointAccountSettings` + `variant="next"` vía `JointAccountSettingsNext` | Hecho |
| `/success` | `SuccessPage` + `variant="next"` vía `SuccessNext` | Hecho |
| `/admin` | `AdminDashboard` + `variant="next"` vía `AdminDashboardNext` | Hecho |
| `/admin/consents` | `ConsentsAdmin` + `variant="next"` vía `ConsentsAdminNext` | Hecho |

---

## Rutas protegidas pendientes de capa Next (contenido legacy dentro del shell)

*(Ninguna pendiente en el mapa actual de `App.tsx`.)*

---

## Rutas admin

| Ruta | Componente | Estado |
|------|------------|--------|
| `/admin` | `AdminDashboard` / `AdminDashboardNext` | Hecho |
| `/admin/consents` | `ConsentsAdmin` / `ConsentsAdminNext` | Hecho |

---

## Otros / fuera de alcance inmediato

| Tema | Notas |
|------|--------|
| `design-mobile-prototype/` | Proyecto Vite aparte; no es la app. `npm run dev` debe ejecutarse en la raíz `TrackerGastos`. |
| Marketing público | Landing, `/premium`, blog: variante Next con `VITE_NEXT_UI=1` (acentos `primary`; helpers `landingAccent` / `pricingAccent`). |
| Auth, onboarding y legales (públicos) | Variante Next con `VITE_NEXT_UI=1` sin shell (`LoginNext`…`LegalDocumentNext`; ver tabla de rutas). |
| `/invite/:token` | Ruta pública registrada en `App.tsx`; `InvitePage` con `variant="next"` vía `InviteNext` si `VITE_NEXT_UI=1` (emails ya usan este path). |
| Enlaces cruzados Inicio ↔ Reportes ↔ Movs | Hecho (`dashboardTab`, chips en Reportes, tab bar, drill-down categoría/cuenta → Movs). |

---

## Qué evitar

- No duplicar lógica de datos ni romper validación Zod.
- No mezclar monedas en totales; no hardcodear zona horaria central.
- No refactors masivos fuera del alcance de la pantalla migrada.
- No cargar charts pesados sin `DeferredMount` / lazy donde aplique.

---

## Historial de cambios (mantener breve)

- Checklist creado; Ayuda y Funciones y planes con variante `next` y wrappers en `ui-next/pages`.
- `HelpCenter` / `FuncionesYPlanes`: prop `variant` (`default` | `next`); acentos `primary` en modo Next; `App.tsx` enruta a `HelpCenterNext` y `FuncionesYPlanesNext` cuando `VITE_NEXT_UI=1`.
- **Alta prioridad (lote 1):** `Calendar`, `Debts`, `Subscriptions` con `variant="next"` (`ScreenHeader`, tokens `primary` en cabeceras/CTA clave); wrappers `CalendarNext`, `DebtsNext`, `SubscriptionsNext`.
- **Prioridad media (lote 2):** `Budgets`, `Goals`, `Recordatorios`, `Events`, `ShoppingList`, `Achievements`, `TaxCenter`, `JointAccountSettings` con `variant="next"`; wrappers en `ui-next/pages`; `App.tsx` enruta cuando `VITE_NEXT_UI=1`.
- Shell: icono Inicio `Home`; tab **Reportes** en barra inferior; mejoras en panel Reportes (periodo personalizado, KPIs vs periodo anterior, por cuenta, `DeferredMount` en charts, export visibles en móvil, enlace a Movs desde categorías/cuentas).
- `/success`: `SuccessPage` con prop `variant` (`default` | `next`); `SuccessNext` en `App.tsx` cuando `VITE_NEXT_UI=1` (`ScreenHeader`, `Card`, CTA `primary`).
- **Admin:** `AdminDashboard` y `ConsentsAdmin` con `variant` + `embedded` en consentimientos embebidos; wrappers `AdminDashboardNext`, `ConsentsAdminNext`; enlace «Volver a la app» / `ScreenHeader` en consentimientos standalone.
- **Shell escritorio + admin:** contenido `md:max-w-2xl` `lg:max-w-4xl`; `/admin/*` oculta FAB y barra inferior, ancho hasta 1600px.
- **Invitaciones:** ruta `/invite/:token`; query `redirect` y `email` con `encodeURIComponent` en enlaces login/registro.
- **Auth (Next):** `Login` y `Register` con prop `variant` (`default` \| `next`); `Register` rellena `email` desde query; enlaces login↔registro preservan `location.search`; `App.tsx` enruta a `LoginNext` / `RegisterNext` cuando `VITE_NEXT_UI=1`.
- **Recuperación:** `ForgotPassword` y `UpdatePassword` con `variant="next"`; wrappers `ForgotPasswordNext`, `UpdatePasswordNext`; enlace «Volver» / login tras envío preserva `location.search`.
- **Onboarding / legales:** `Onboarding` y `LegalDocument` con `variant="next"` (tokens `primary`, tarjeta alineada a auth); `OnboardingNext`, `LegalDocumentNext` en `App.tsx` con `VITE_NEXT_UI=1`.
- **Marketing web:** `Landing`, `PricingPage`, `Blog`, `BlogPost` con `variant="next"`; `LandingNext`, `PricingNext`, `BlogNext`, `BlogPostNext`; mapas de clases `landingAccent.ts` y `pricingAccent.ts` (emerald → primary donde aplica; plan trimestral sigue en azul).
- **Auth callback:** `AuthCallback` con `variant="next"` (carga / éxito / error con tarjeta y tokens `primary`; botón error → login preserva query); `AuthCallbackNext` en `App.tsx`.
- **Ámbito Next:** `useNextUi` = `VITE_NEXT_UI=1` **y** `isPwaOrTwaClient()` (`src/utils/isPwaOrTwaClient.ts`); web en pestaña = UI clásica; PWA/TWA = `*Next`. Prueba local: `?simulate_pwa=true`.
