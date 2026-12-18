import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { PhoneViewport } from './ui/Primitives'
import { MobileAppChrome } from './layout/MobileAppChrome'
import { VistaGeneralScreen } from './pages/VistaGeneralScreen'
import { ProfileScreen } from './pages/ProfileScreen'
import { MoreScreen } from './pages/MoreScreen'
import { ModulePlaceholder } from './pages/ModulePlaceholder'
import {
  LandingScreen,
  LoginScreen,
  SimplePublicScreen,
  OnboardingScreen,
  BlogListScreen,
  BlogPostScreen,
  PremiumPublicScreen,
} from './pages/PublicScreens'
import {
  DemoSearch,
  DemoNotifications,
  DemoOffline,
  DemoSync,
  DemoAnnouncement,
  DemoTutorial,
  DemoBackup,
  DemoTheme,
  DemoInstall,
  DemoTransaction,
  DemoTransfer,
  DemoPremium,
  DemoReferrals,
  DemoChat,
  DemoSubscriptionAlert,
  AdminScreen,
  AdminConsentsScreen,
} from './pages/DemoScreens'

function SuccessScreen() {
  return (
    <div className="px-6 py-12 text-center flex flex-col min-h-[100dvh]">
      <img src="/logo.png" alt="" className="w-16 h-16 object-contain mx-auto mb-6" />
      <h1 className="text-xl font-bold text-ink-900">¡Todo listo!</h1>
      <p className="text-sm text-ink-600 mt-2 mb-8">Confirmación post-compra (mock).</p>
      <Link
        to="/app/vista-general"
        className="inline-block py-3 px-6 rounded-xl bg-accent text-white font-semibold"
      >
        Ir al inicio
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <PhoneViewport>
      <Routes>
        <Route path="/" element={<LandingScreen />} />
        <Route path="/login" element={<LoginScreen />} />
        <Route
          path="/register"
          element={<SimplePublicScreen title="Registro" subtitle="Formulario de registro (solo maqueta)." />}
        />
        <Route
          path="/forgot-password"
          element={<SimplePublicScreen title="Recuperar" subtitle="Te enviaremos un enlace (mock)." />}
        />
        <Route
          path="/update-password"
          element={<SimplePublicScreen title="Nueva contraseña" subtitle="Define tu nueva clave (mock)." />}
        />
        <Route path="/onboarding" element={<OnboardingScreen />} />
        <Route
          path="/auth/callback"
          element={<SimplePublicScreen title="Conectando…" subtitle="Callback de autenticación (mock)." />}
        />
        <Route
          path="/legal/:docId"
          element={<SimplePublicScreen title="Documento legal" subtitle="Texto legal placeholder." />}
        />
        <Route path="/premium" element={<PremiumPublicScreen />} />
        <Route path="/blog" element={<BlogListScreen />} />
        <Route path="/blog/:slug" element={<BlogPostScreen />} />

        <Route path="/app/success" element={<SuccessScreen />} />

        <Route element={<MobileAppChrome />}>
          <Route path="/app" element={<Navigate to="/app/vista-general" replace />} />
          <Route path="/app/vista-general" element={<VistaGeneralScreen />} />
          <Route
            path="/app/transactions"
            element={
              <ModulePlaceholder
                kicker="Movimientos"
                description="Lista filtrable de ingresos y gastos. Una sola acción primaria: registrar."
                emptyHint="Aún no hay movimientos este mes."
              />
            }
          />
          <Route
            path="/app/accounts"
            element={
              <ModulePlaceholder
                kicker="Patrimonio líquido"
                description="Cuentas bancarias y tarjetas con saldos por moneda."
              />
            }
          />
          <Route
            path="/app/debts"
            element={
              <ModulePlaceholder kicker="Compromisos" description="Préstamos, cuotas y a quién debes (o te deben)." />
            }
          />
          <Route
            path="/app/calendar"
            element={<ModulePlaceholder kicker="Mes" description="Vista mensual de cargos y recordatorios financieros." />}
          />
          <Route
            path="/app/subscriptions"
            element={
              <ModulePlaceholder kicker="Recurrentes" description="Servicios con cargo automático y costo anual proyectado." />
            }
          />
          <Route
            path="/app/recordatorios"
            element={<ModulePlaceholder kicker="Recordatorios" description="Alertas personalizadas que no pierdas de vista." />}
          />
          <Route
            path="/app/reports"
            element={
              <ModulePlaceholder kicker="Informes" description="Resúmenes por categoría y período sin mezclar monedas." />
            }
          />
          <Route
            path="/app/budgets"
            element={
              <ModulePlaceholder premium kicker="Límites" description="Tope por categoría con semáforo de avance." emptyHint="Crea tu primer presupuesto mensual." />
            }
          />
          <Route
            path="/app/taxes"
            element={
              <ModulePlaceholder
                premium
                kicker="Tributario"
                description="Transacciones con tipo de documento para tu contabilidad."
              />
            }
          />
          <Route
            path="/app/goals"
            element={
              <ModulePlaceholder premium kicker="Objetivos" description="Metas de ahorro con progreso visible." />
            }
          />
          <Route
            path="/app/events"
            element={
              <ModulePlaceholder premium kicker="Proyectos" description="Agrupa gastos de un evento (viaje, boda, etc.)." />
            }
          />
          <Route
            path="/app/achievements"
            element={
              <ModulePlaceholder premium kicker="Progreso" description="Logros y niveles sin distraer del dinero real." />
            }
          />
          <Route
            path="/app/shopping"
            element={
              <ModulePlaceholder premium kicker="Compras" description="Lista con presupuesto de bolsa vs real." />
            }
          />
          <Route
            path="/app/joint-account"
            element={
              <ModulePlaceholder
                premium
                kicker="Hogar"
                description="Cuenta compartida: miembros e invitaciones."
              />
            }
          />
          <Route
            path="/app/help"
            element={
              <ModulePlaceholder kicker="Ayuda" description="Búsqueda y guías rápidas. Enlace a funciones y planes." />
            }
          />
          <Route
            path="/app/funciones-planes"
            element={
              <ModulePlaceholder kicker="Comparativa" description="Qué incluye gratis vs Premium (informativo)." />
            }
          />
          <Route path="/app/profile" element={<ProfileScreen />} />
          <Route path="/app/more" element={<MoreScreen />} />

          <Route path="/app/demo/search" element={<DemoSearch />} />
          <Route path="/app/demo/notifications" element={<DemoNotifications />} />
          <Route path="/app/demo/offline" element={<DemoOffline />} />
          <Route path="/app/demo/sync" element={<DemoSync />} />
          <Route path="/app/demo/announcement" element={<DemoAnnouncement />} />
          <Route path="/app/demo/tutorial" element={<DemoTutorial />} />
          <Route path="/app/demo/backup" element={<DemoBackup />} />
          <Route path="/app/demo/theme" element={<DemoTheme />} />
          <Route path="/app/demo/install" element={<DemoInstall />} />
          <Route path="/app/demo/transaction" element={<DemoTransaction />} />
          <Route path="/app/demo/transfer" element={<DemoTransfer />} />
          <Route path="/app/demo/premium" element={<DemoPremium />} />
          <Route path="/app/demo/referrals" element={<DemoReferrals />} />
          <Route path="/app/demo/chat" element={<DemoChat />} />
          <Route path="/app/demo/subscription-alert" element={<DemoSubscriptionAlert />} />
          <Route path="/app/admin" element={<AdminScreen />} />
          <Route path="/app/admin/consents" element={<AdminConsentsScreen />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PhoneViewport>
  )
}
