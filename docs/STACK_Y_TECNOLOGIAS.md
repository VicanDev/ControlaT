# ControlaT – Stack y tecnologías del proyecto

Guía para especializarte y profundizar en cada herramienta, lenguaje y concepto que usa el proyecto.

---

## 1. Lenguajes

| Lenguaje | Dónde se usa | Para profundizar |
|----------|--------------|------------------|
| **TypeScript** | Todo el frontend (`src/`), configs (`vite.config.ts`, `capacitor.config.ts`, `vitest.config.ts`) | Tipado estático, generics, utility types, `strict` mode, inferencia. |
| **JavaScript** | Configs legacy (`eslint.config.js`, `postcss.config.js`, `tailwind.config.js`) | Módulos ESM, `export/import`. |
| **SQL** (PostgreSQL) | `supabase/migrations/*.sql`, `supabase_migrations/*.sql`, `sql_scripts/` | DDL/DML, RLS (Row Level Security), triggers, funciones PL/pgSQL, índices, transacciones. |
| **CSS** | `src/index.css`, clases de Tailwind en JSX | Variables CSS, Tailwind (utilidades, responsive, dark mode), animaciones. |
| **Markdown** | `public/legal/*.md`, docs | Solo lectura de documentos legales. |

---

## 2. Núcleo del frontend

| Tecnología | Versión / uso | Qué aprender |
|------------|----------------|--------------|
| **React** | 19.x | Componentes funcionales, hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`), composición, contexto, lazy + Suspense. |
| **React Router** | 6.x | `BrowserRouter`, `Routes`, `Route`, `Navigate`, `useNavigate`, `useLocation`, `Outlet`, rutas protegidas, lazy routes. |
| **Vite** | 6.x | Build tool, ESM, HMR, `defineConfig`, plugins, aliases (`@/`), `manualChunks`, variables de entorno. |
| **TypeScript** | 5.x | Interfaces, tipos para props, generics en hooks y servicios, `strict`, path mapping. |

---

## 3. Estilos y UI

| Tecnología | Uso | Qué aprender |
|------------|-----|--------------|
| **Tailwind CSS** | 3.x, clases en todo el proyecto | Utilidades, responsive (`sm:`, `md:`), dark (`dark:`), estados (`hover:`, `focus:`), diseño consistente. |
| **PostCSS** | Pipeline para Tailwind | Configuración, autoprefixer. |
| **Framer Motion** | Animaciones | `motion`, `AnimatePresence`, `layout`, transiciones, gestos. |
| **Headless UI** | Algunos componentes | Componentes sin estilo (accesibilidad, comportamiento). |
| **Lucide React** | Iconos | Import por nombre, tamaño y color vía props/className. |
| **clsx / tailwind-merge** | Clases condicionales | `cn()` para combinar clases y evitar conflictos. |

---

## 4. Estado y datos en el cliente

| Tecnología | Uso | Qué aprender |
|------------|-----|--------------|
| **TanStack Query (React Query)** | 5.x | `useQuery`, `useMutation`, `queryKey`, `staleTime`, `gcTime`, invalidación, persistencia con `persist-client`. |
| **Context API** | Varios providers | `AuthContext`, `ProfileContext`, `CurrencyContext`, `ThemeContext`, etc. Patrón provider/consumer. |
| **Estado local** | `useState`, `useRef` | Cuándo usar cada uno, evitar re-renders innecesarios. |

---

## 5. Backend y base de datos

| Tecnología | Uso | Qué aprender |
|------------|-----|--------------|
| **Supabase** | BaaS completo | Auth (email, magic link, sesión), base de datos PostgreSQL, Realtime, Storage, RPC. |
| **Supabase JS** | `@supabase/supabase-js` | `createClient`, `from()`, `select()`, `insert()`, `update()`, `upsert()`, `rpc()`, `auth.getSession()`, políticas RLS. |
| **PostgreSQL** | Motor de Supabase | Tipos, constraints, índices, triggers, funciones, RLS policies, migraciones. |
| **Migraciones** | `supabase/migrations/` | Convención de nombres, orden, migraciones reversibles cuando aplique. |

---

## 6. Validación y formas

| Tecnología | Uso | Qué aprender |
|------------|-----|--------------|
| **Zod** | 4.x, en `src/schemas/` | `z.object()`, `z.string()`, `z.number()`, `.optional()`, `.refine()`, validación de formularios y respuestas API. |

---

## 7. Servicios externos e integraciones

| Servicio | Uso | Qué aprender |
|----------|-----|--------------|
| **OneSignal** | Push (PWA y app) | SDK web, suscripción, external user id, integración con Service Worker. |
| **Google Generative AI (Gemini)** | `@google/generative-ai` | Uso en agentes/insights, prompts, límites y coste. |
| **Sentry** | `@sentry/react` | Errores y performance en producción, source maps, release tracking. |
| **Google Analytics (GA4)** | `react-ga4` | Eventos, page views, conversiones. |

---

## 8. PWA y apps nativas

| Tecnología | Uso | Qué aprender |
|------------|-----|--------------|
| **Vite PWA** | `vite-plugin-pwa` | Manifest, Service Worker, Workbox, caché, offline, shortcuts. |
| **Trusted Web Activity (TWA)** | Módulo `app/` (lat.contro.app) | Wrapper oficial para Play Store. Siempre generar el `.aab` desde `app/` con `./gradlew :app:bundleRelease`. |
| **Capacitor** | 8.x, Android/iOS (módulo `android/`) | Bridge web–nativo para futuras apps. No se usa para la app actual de Play Store. |

---

## 9. Librerías por dominio

| Dominio | Librerías | Para qué |
|---------|-----------|----------|
| **Gráficos** | Recharts | Gráficos de gastos, tendencias, comparativas. |
| **PDF / export** | jsPDF, jsPDF-AutoTable, html2canvas | Exportar reportes o capturas. |
| **Excel** | ExcelJS | Export de datos (ej. admin). |
| **Fechas** | date-fns | `format`, `differenceInDays`, locale `es`, parsing. |
| **Markdown en UI** | react-markdown, remark-gfm | Render de texto con formato (ayuda, legal, etc.). |
| **Notificaciones UI** | react-hot-toast | Toasts de éxito/error. |
| **Otros** | uuid, papaparse, canvas-confetti, driver.js, react-colorful | IDs, CSV, celebraciones, tours, color picker. |

---

## 10. Testing y calidad de código

| Herramienta | Uso | Qué aprender |
|-------------|-----|--------------|
| **Vitest** | 4.x | Tests unitarios y de integración, `describe`/`it`, mocks, coverage. |
| **ESLint** | 9.x, flat config | Reglas JS/TS y React, `eslint.config.js`, TypeScript ESLint. |
| **TypeScript** | `tsc -b` en build | Errores de tipo antes del build. |

---

## 11. Conceptos y patrones que verás en el código

- **Lazy loading**: rutas y componentes con `lazy()` + `Suspense`.
- **Custom hooks**: lógica reutilizable (`useAccounts`, `useTransactionsByMonth`, `useCurrency`, etc.).
- **Servicios por dominio**: `transactionService`, `accountService`, `supabase`, etc., separados del UI.
- **RLS (Row Level Security)**: políticas en PostgreSQL para que cada usuario solo vea sus datos.
- **Auth flow**: Supabase Auth, refresh token, redirección post-login, rutas protegidas.
- **Offline / sync**: lógica de cola y sincronización con Supabase al recuperar conexión.
- **Context + hook**: exponer estado global vía `useContext` y hooks propios (`useAuth`, `useProfile`).
- **Code splitting**: `manualChunks` en Vite (vendor, supabase, query, etc.).

---

## 12. Orden sugerido para estudiar a profundidad

1. **TypeScript** (bases y tipado en React).
2. **React** (hooks, composición, contexto).
3. **React Router** (rutas, navegación, estado en `location`).
4. **Tailwind CSS** (sistema de diseño y utilidades).
5. **Vite** (config, build, alias, env).
6. **Supabase** (Auth, DB, Realtime, desde la doc oficial).
7. **PostgreSQL y SQL** (esquema, RLS, triggers, migraciones).
8. **TanStack Query** (caché, fetching, mutaciones).
9. **Zod** (esquemas y validación).
10. **PWA + Capacitor** (si te interesa mobile/offline).

Con esto tienes el mapa completo del proyecto para profundizar en cada capa.
