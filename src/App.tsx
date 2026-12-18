import { Suspense, lazy, useEffect, useRef, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { usePlatform } from './context/PlatformContext'
import { useProfile } from './context/ProfileContext'
import { useShouldUseNextUi } from './hooks/useShouldUseNextUi'
import { useGoogleAnalytics } from './hooks/useGoogleAnalytics'
import { usePageTracking } from './hooks/useAnalytics'
import { useRecurringPayments } from './hooks/useRecurringPayments'
import { Toaster } from 'react-hot-toast'
import OneSignal from 'react-onesignal'
import ProtectedLayout from './layouts/ProtectedLayout'
import AdminRoute from './components/admin/AdminRoute'
import { CurrencyProvider } from './context/CurrencyContext'
import { PlatformProvider } from './context/PlatformContext'
import { PrivacyProvider } from './context/PrivacyContext'
import { ThemeProvider } from './context/ThemeContext'
import { CookieBanner } from './components/legal/CookieBanner'
import { GamificationProvider } from './features/gamification/context/GamificationContext'
import { supabase } from './services/supabase'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { AppUpdateProvider } from './context/AppUpdateContext'




// Lazy Load Pages
const Login = lazy(() => import('./pages/auth/Login'))
const LoginNext = lazy(() => import('./ui-next/pages/LoginNext'))
const Register = lazy(() => import('./pages/auth/Register'))
const RegisterNext = lazy(() => import('./ui-next/pages/RegisterNext'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))
const ForgotPasswordNext = lazy(() => import('./ui-next/pages/ForgotPasswordNext'))
const UpdatePassword = lazy(() => import('./pages/auth/UpdatePassword'))
const UpdatePasswordNext = lazy(() => import('./ui-next/pages/UpdatePasswordNext'))
const VistaGeneral = lazy(() => import('./pages/VistaGeneral'))
const VistaGeneralNext = lazy(() => import('./ui-next/pages/VistaGeneralNext'))
const Budgets = lazy(() => import('./pages/Budgets'))
const Subscriptions = lazy(() => import('./pages/Subscriptions'))
const SubscriptionsNext = lazy(() => import('./ui-next/pages/SubscriptionsNext'))
const Goals = lazy(() => import('./pages/Goals'))
const Reports = lazy(() => import('./pages/Reports'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const ConsentsAdmin = lazy(() => import('./pages/admin/ConsentsAdmin'))
const AdminDashboardNext = lazy(() => import('./ui-next/pages/AdminDashboardNext'))
const ConsentsAdminNext = lazy(() => import('./ui-next/pages/ConsentsAdminNext'))
const Landing = lazy(() => import('./pages/Landing'))
const LandingNext = lazy(() => import('./ui-next/pages/LandingNext'))
const Transactions = lazy(() => import('./pages/Transactions'))
const TransactionsNext = lazy(() => import('./ui-next/pages/TransactionsNext'))
const Calendar = lazy(() => import('./pages/Calendar'))
const CalendarNext = lazy(() => import('./ui-next/pages/CalendarNext'))
const Debts = lazy(() => import('./pages/Debts'))
const DebtsNext = lazy(() => import('./ui-next/pages/DebtsNext'))
const ProfilePage = lazy(() => import('./pages/settings/Profile'))
const ProfileNextPage = lazy(() => import('./ui-next/pages/settings/ProfileNext'))
const JointAccountSettings = lazy(() => import('./pages/JointAccountSettings'))
const LegalDocument = lazy(() => import('./pages/LegalDocument'))
const LegalDocumentNext = lazy(() => import('./ui-next/pages/LegalDocumentNext'))
const PricingPage = lazy(() => import('./pages/PricingPage'))
const PricingNext = lazy(() => import('./ui-next/pages/PricingNext'))
const Events = lazy(() => import('./pages/Events'))
const ShoppingList = lazy(() => import('./pages/ShoppingList'))
const Onboarding = lazy(() => import('./pages/Onboarding'))
const OnboardingNext = lazy(() => import('./ui-next/pages/OnboardingNext'))
const GoogleSheetsCallback = lazy(() => import('./pages/GoogleSheetsCallback'))
const WelcomePage = lazy(() => import('./pages/WelcomePage'))
const WelcomePageNext = lazy(() => import('./ui-next/pages/WelcomePageNext'))
const HelpCenter = lazy(() => import('./pages/HelpCenter'))
const HelpCenterNext = lazy(() => import('./ui-next/pages/HelpCenterNext'))
const FuncionesYPlanes = lazy(() => import('./pages/FuncionesYPlanes'))
const FuncionesYPlanesNext = lazy(() => import('./ui-next/pages/FuncionesYPlanesNext'))
const Achievements = lazy(() => import('./pages/Achievements'))
const Accounts = lazy(() => import('./pages/Accounts'))
const CuentasNext = lazy(() => import('./ui-next/pages/CuentasNext'))
const TaxCenter = lazy(() => import('./pages/TaxCenter'))
const AuthCallback = lazy(() => import('./pages/auth/AuthCallback'))
const AuthCallbackNext = lazy(() => import('./ui-next/pages/AuthCallbackNext'))
const AuthBridgeNext = lazy(() => import('./ui-next/pages/AuthBridgeNext'))
const SuccessPage = lazy(() => import('./pages/SuccessPage'))
const SuccessNext = lazy(() => import('./ui-next/pages/SuccessNext'))
const Blog = lazy(() => import('./pages/Blog'))
const BlogNext = lazy(() => import('./ui-next/pages/BlogNext'))
const BlogPost = lazy(() => import('./pages/BlogPost'))
const BlogPostNext = lazy(() => import('./ui-next/pages/BlogPostNext'))
const Recordatorios = lazy(() => import('./pages/Recordatorios'))
const ReportsNext = lazy(() => import('./ui-next/pages/ReportsNext'))
const MoreNext = lazy(() => import('./ui-next/pages/MoreNext'))
const BudgetsNext = lazy(() => import('./ui-next/pages/BudgetsNext'))
const GoalsNext = lazy(() => import('./ui-next/pages/GoalsNext'))
const RecordatoriosNext = lazy(() => import('./ui-next/pages/RecordatoriosNext'))
const EventsNext = lazy(() => import('./ui-next/pages/EventsNext'))
const ShoppingListNext = lazy(() => import('./ui-next/pages/ShoppingListNext'))
const AchievementsNext = lazy(() => import('./ui-next/pages/AchievementsNext'))
const TaxCenterNext = lazy(() => import('./ui-next/pages/TaxCenterNext'))
const JointAccountSettingsNext = lazy(() => import('./ui-next/pages/JointAccountSettingsNext'))
const InvitePage = lazy(() => import('./pages/InvitePage'))
const InviteNext = lazy(() => import('./ui-next/pages/InviteNext'))


// Loading Component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-900">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
  </div>
)

/**
 * =====================================================
 * APP PREMIUM GUARD — Compliance PWA/TWA
 * =====================================================
 * Bloquea el acceso a rutas premium para usuarios FREE
 * cuando están en entorno PWA o TWA (Play Store).
 *
 * REGLA:
 *   WEB (navegador) → pass-through, sin restricción
 *   PWA/TWA + FREE  → redirect a /vista-general
 *   PWA/TWA + PREMIUM → pass-through
 * =====================================================
 */
function AppPremiumGuard({ children }: { children: ReactNode }) {
  const { hidePremiumLockUi } = usePlatform()
  const { isPremium, loading } = useProfile()

  // Mientras carga el perfil, no renderizamos nada para evitar flash
  if (loading) return <PageLoader />

  // FREE + modo App → redirigir al home
  if (hidePremiumLockUi && !isPremium) {
    return <Navigate to="/vista-general" replace />
  }

  return <>{children}</>
}


function App() {
  const oneSignalReadyRef = useRef(false)
  const useNextUi = useShouldUseNextUi()
  useGoogleAnalytics() // Initialize and track pages
  usePageTracking() // Internal analytics
  useRecurringPayments() // Auto-pay subscriptions

  useEffect(() => {
    // Initializing OneSignal
    const initOneSignal = async () => {
      try {
        await OneSignal.init({
          appId: "c09717fa-529d-499d-9a2e-6e32df2bc0dd",
          // Eliminamos serviceWorkerPath explícito para dejar que coincida con el registro del PWA 
          // y no genere una "pelea" por el controlador (controllerchange loop)
          allowLocalhostAsSecureOrigin: true,
          // Customizing the Prompt
          promptOptions: {
            slidedown: {
              prompts: [
                {
                  type: "push",
                  autoPrompt: false, // We trigger it manually
                  text: {
                    actionMessage: "🔔 ControlaT: ¿Quieres recibir recordatorios de tus finanzas?",
                    acceptButton: "¡Sí, activar! 🚀",
                    cancelButton: "Ahora no"
                  },
                  delay: {
                    pageViews: 0,
                    timeDelay: 0
                  }
                }
              ]
            }
          }
        })

        // Force language to Spanish just in case
        OneSignal.User.setLanguage('es')
        oneSignalReadyRef.current = true

        // Enlazar usuario YA iniciado (onAuthStateChange puede haber disparado antes de init)
        const { data: { session } } = await supabase.auth.getSession()
        if (session?.user?.id) {
          OneSignal.login(session.user.id).catch(console.error)
        }
      } catch (error) {
        console.error('OneSignal Init Error:', error)
      }
    }

    initOneSignal()

    // ── Link Supabase user ID as OneSignal external_id ──────────────────────
    // This is CRITICAL: without this, the Edge Function can't send targeted pushes.
    // We call it on init AND on every auth state change so it stays in sync.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (session?.user?.id) {
        // Guardar timezone siempre (no depende de OneSignal)
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
        if (tz) {
          supabase
            .from('profiles')
            .update({ timezone: tz })
            .eq('id', session.user.id)
            .then(({ error }) => {
              if (error) console.error('[Timezone] Error saving timezone:', error.message)
            })
        }

        // Solo llamar login cuando OneSignal ya está listo.
        // Si aún no está listo, el login se hará al terminar init() vía getSession().
        if (oneSignalReadyRef.current) {
          OneSignal.login(session.user.id).catch(console.error)
        }
      } else {
        // Solo hacer logout cuando OneSignal ya está listo
        if (oneSignalReadyRef.current) {
          OneSignal.logout().catch(console.error)
        }
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <ThemeProvider>
      <PlatformProvider>
        <PrivacyProvider>
          <CurrencyProvider>
            <AppUpdateProvider>
              <GamificationProvider>
                <Toaster position="top-right" />
                <Suspense fallback={<PageLoader />}>

                  <Routes>
                    <Route path="/login" element={useNextUi ? <LoginNext /> : <Login />} />
                    <Route path="/register" element={useNextUi ? <RegisterNext /> : <Register />} />
                    <Route path="/forgot-password" element={useNextUi ? <ForgotPasswordNext /> : <ForgotPassword />} />
                    <Route path="/update-password" element={useNextUi ? <UpdatePasswordNext /> : <UpdatePassword />} />
                    <Route path="/onboarding" element={useNextUi ? <OnboardingNext /> : <Onboarding />} />
                    <Route path="/bienvenida" element={useNextUi ? <WelcomePageNext /> : <WelcomePage />} />
                    <Route path="/auth/callback" element={useNextUi ? <AuthCallbackNext /> : <AuthCallback />} />
                    <Route path="/google-sheets/callback" element={<GoogleSheetsCallback />} />
                    <Route
                      path="/invite/:token"
                      element={useNextUi ? <InviteNext /> : <InvitePage />}
                    />
                    <Route path="/auth/bridge" element={<AuthBridgeNext />} />

                    {/* Legal Routes */}
                    <Route path="/legal/:docId" element={useNextUi ? <LegalDocumentNext /> : <LegalDocument />} />

                    {/* Public Routes */}
                    <Route path="/" element={useNextUi ? <LandingNext /> : <Landing />} />
                    <Route path="/premium" element={useNextUi ? <PricingNext /> : <PricingPage />} />
                    <Route path="/pricing" element={<Navigate to="/premium" replace />} />
                    <Route path="/blog" element={useNextUi ? <BlogNext /> : <Blog />} />
                    <Route path="/blog/:slug" element={useNextUi ? <BlogPostNext /> : <BlogPost />} />


                    <Route element={<ProtectedLayout />}>
                      <Route path="/vista-general" element={useNextUi ? <VistaGeneralNext /> : <VistaGeneral />} />
                      <Route path="/joint" element={<Navigate to="/joint/vista-general" replace />} />
                      <Route path="/joint/vista-general" element={useNextUi ? <VistaGeneralNext /> : <VistaGeneral />} />

                      <Route path="/mas" element={useNextUi ? <MoreNext /> : <Navigate to="/help" replace />} />
                      <Route path="/joint/mas" element={useNextUi ? <MoreNext /> : <Navigate to="/joint/help" replace />} />

                      <Route path="/help" element={useNextUi ? <HelpCenterNext /> : <HelpCenter />} />
                      <Route path="/joint/help" element={useNextUi ? <HelpCenterNext /> : <HelpCenter />} />

                      <Route path="/funciones-y-planes" element={useNextUi ? <FuncionesYPlanesNext /> : <FuncionesYPlanes />} />
                      <Route path="/joint/funciones-y-planes" element={useNextUi ? <FuncionesYPlanesNext /> : <FuncionesYPlanes />} />

                      {/* 🚫 COMPLIANCE: Achievements es premium — oculto para FREE en PWA/TWA */}
                      <Route path="/achievements" element={<AppPremiumGuard>{useNextUi ? <AchievementsNext /> : <Achievements />}</AppPremiumGuard>} />
                      <Route path="/joint/achievements" element={<AppPremiumGuard>{useNextUi ? <AchievementsNext /> : <Achievements />}</AppPremiumGuard>} />

                      <Route path="/transactions" element={useNextUi ? <TransactionsNext /> : <Transactions />} />
                      <Route path="/joint/transactions" element={useNextUi ? <TransactionsNext /> : <Transactions />} />

                      {/* 🚫 COMPLIANCE: Taxes es premium — oculto para FREE en PWA/TWA */}
                      <Route path="/taxes" element={<AppPremiumGuard>{useNextUi ? <TaxCenterNext /> : <TaxCenter />}</AppPremiumGuard>} />
                      <Route path="/joint/taxes" element={<AppPremiumGuard>{useNextUi ? <TaxCenterNext /> : <TaxCenter />}</AppPremiumGuard>} />

                      <Route path="/accounts" element={useNextUi ? <CuentasNext /> : <Accounts />} />
                      <Route path="/joint/accounts" element={useNextUi ? <CuentasNext /> : <Accounts />} />
                      <Route path="/calendar" element={useNextUi ? <CalendarNext /> : <Calendar />} />
                      <Route path="/joint/calendar" element={useNextUi ? <CalendarNext /> : <Calendar />} />
                      <Route path="/debts" element={useNextUi ? <DebtsNext /> : <Debts />} />
                      <Route path="/joint/debts" element={useNextUi ? <DebtsNext /> : <Debts />} />

                      {/* 🚫 COMPLIANCE: Events es premium — oculto para FREE en PWA/TWA */}
                      <Route path="/events" element={<AppPremiumGuard>{useNextUi ? <EventsNext /> : <Events />}</AppPremiumGuard>} />
                      <Route path="/joint/events" element={<AppPremiumGuard>{useNextUi ? <EventsNext /> : <Events />}</AppPremiumGuard>} />

                      {/* 🚫 COMPLIANCE: Shopping es premium — oculto para FREE en PWA/TWA */}
                      <Route path="/shopping" element={<AppPremiumGuard>{useNextUi ? <ShoppingListNext /> : <ShoppingList />}</AppPremiumGuard>} />
                      <Route path="/joint/shopping" element={<AppPremiumGuard>{useNextUi ? <ShoppingListNext /> : <ShoppingList />}</AppPremiumGuard>} />

                      {/* Budgets y Goals: Disponibles para FREE (hasta 3) y PRO (ilimitados) */}
                      <Route path="/budgets" element={useNextUi ? <BudgetsNext /> : <Budgets />} />
                      <Route path="/joint/budgets" element={useNextUi ? <BudgetsNext /> : <Budgets />} />
                      <Route path="/goals" element={useNextUi ? <GoalsNext /> : <Goals />} />
                      <Route path="/joint/goals" element={useNextUi ? <GoalsNext /> : <Goals />} />
                      <Route path="/subscriptions" element={useNextUi ? <SubscriptionsNext /> : <Subscriptions />} />
                      <Route path="/joint/subscriptions" element={useNextUi ? <SubscriptionsNext /> : <Subscriptions />} />
                      <Route path="/recordatorios" element={useNextUi ? <RecordatoriosNext /> : <Recordatorios />} />
                      <Route path="/joint/recordatorios" element={useNextUi ? <RecordatoriosNext /> : <Recordatorios />} />

                      <Route path="/reports" element={useNextUi ? <ReportsNext /> : <Reports />} />
                      <Route path="/joint/reports" element={useNextUi ? <ReportsNext /> : <Reports />} />

                      <Route path="/profile" element={useNextUi ? <ProfileNextPage /> : <ProfilePage />} />
                      <Route path="/joint/profile" element={useNextUi ? <ProfileNextPage /> : <ProfilePage />} />

                      <Route path="/joint-account" element={useNextUi ? <JointAccountSettingsNext /> : <JointAccountSettings />} />
                      <Route path="/joint/joint-account" element={useNextUi ? <JointAccountSettingsNext /> : <JointAccountSettings />} />

                      <Route path="/success" element={useNextUi ? <SuccessNext /> : <SuccessPage />} />
                      <Route path="/joint/success" element={useNextUi ? <SuccessNext /> : <SuccessPage />} />

                      {/* Admin Routes */}
                      <Route element={<AdminRoute />}>
                        <Route path="/admin" element={useNextUi ? <AdminDashboardNext /> : <AdminDashboard />} />
                        <Route path="/admin/consents" element={useNextUi ? <ConsentsAdminNext /> : <ConsentsAdmin />} />
                      </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>

                </Suspense>

                {/* Cookie Banner */}
                <CookieBanner />
              </GamificationProvider>

            </AppUpdateProvider>
          </CurrencyProvider>
        </PrivacyProvider>
      </PlatformProvider>
    </ThemeProvider>
  )
}

export default App
