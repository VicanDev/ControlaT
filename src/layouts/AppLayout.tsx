import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Home, Receipt, PieChart, LogOut, Menu, X, CreditCard, HandCoins, PiggyBank, CalendarClock, Bell, ShieldCheck, AlertTriangle, Info, CheckCircle, Users, Sparkles, ShoppingCart, Target, RefreshCw, Search, HelpCircle, Trophy, Briefcase, Gem, Lock, Settings, Repeat } from 'lucide-react'
import { useState, useEffect } from 'react'
import { adminService, type Announcement } from '@/services/admin'
import { todayLocal } from '../utils/dateParser'
import { cn } from '@/lib/utils'
import { ModeToggle } from '@/components/ModeToggle'
import { PrivacyToggle } from '../components/PrivacyToggle'

import { useTheme } from '../context/ThemeContext'
// import { GamificationOverlay } from '../features/gamification/components/GamificationOverlay' // Disabled for production
import { SubscriptionAlert, UserProfileCard } from '@/components/SubscriptionAlert'
import { useProfile } from '../context/ProfileContext'
import { usePlatform } from '../context/PlatformContext'
import { InstallPWA } from '@/components/InstallPWA'
import { useAlertCounts } from '@/hooks/useAlertCounts'
import { OfflineBanner } from '@/components/ui/OfflineBanner'

import { GlobalSearch } from '@/components/ui/GlobalSearch'
import { NotificationCenter } from '@/components/notifications/NotificationCenter'
import { useAppShortcut } from '@/hooks/useAppShortcut'
import { OfflinePendingBadge } from '@/components/offline/OfflinePendingBadge'
import { usePageFocus } from '@/hooks/usePageFocus'
import { useAppUpdate } from '@/context/AppUpdateContext'

import { FloatingActionMenu } from '@/components/dashboard/FloatingActionMenu'
import { useAccountProfiles } from '@/hooks/useJointAccount'
import { useWorld } from '@/context/WorldContext'

export default function AppLayout() {
    const { signOut, user } = useAuth()
    const { isPremium, profile, isExpertMode, toggleExpertMode, isAdmin } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const { counts: alertCounts } = useAlertCounts()
    const location = useLocation()
    const { mode, toWorldPath } = useWorld()
    const navigate = useNavigate()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { accent } = useTheme()
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

    // Aplica color Indigo al Mundo Mancomunado
    useEffect(() => {
        if (mode === 'joint') {
            document.documentElement.setAttribute('data-accent', 'indigo')
            // Añadimos clase para uso específico local
            document.documentElement.classList.add('theme-joint')
        } else {
            // Restaura el theme del usuario
            document.documentElement.setAttribute('data-accent', accent)
            document.documentElement.classList.remove('theme-joint')
        }
    }, [mode, accent])

    // Auto-redirect: si el usuario tiene cuenta mancomunada activa, siempre debe estar en /joint/*
    // Esto reemplaza el DailyWorldSelector — ya no hay elección: el mundo mancomunado es el único.
    // Los filtros por usuario DENTRO del mundo mancomunado (userIdFilter) no se ven afectados.
    useEffect(() => {
        if (!profiles) return // Aún cargando, no hacer nada
        const hasJointAccount = profiles.length > 1
        if (!hasJointAccount) return // Solo personal, no redirigir
        const isPersonalRoute = !location.pathname.startsWith('/joint')
        const isExemptRoute = location.pathname.startsWith('/admin') || location.pathname === '/joint-account'
        if (isPersonalRoute && !isExemptRoute) {
            navigate('/joint' + location.pathname, { replace: true })
        }
    }, [profiles, location.pathname, navigate])

    // Cierra el sidebar automáticamente en cualquier cambio de ruta
    useEffect(() => {
        setIsMobileMenuOpen(false)
    }, [location.pathname])

    // ✅ Modal 1x day: show Premium upsell once per day when entering locked panels
    // After closing, user can use the panel in read-only mode freely
    const handlePremiumNavClick = (href: string) => {
        setIsMobileMenuOpen(false)
        if (isPremium) return // Premium users: nothing extra needed

        const today = todayLocal() // 'YYYY-MM-DD' in local time
        const storageKey = `premium_modal_shown_${today}_${href}`
        const alreadyShownToday = localStorage.getItem(storageKey)

        if (!alreadyShownToday) {
            // First visit to this panel today → show modal AND navigate
            localStorage.setItem(storageKey, '1')
            window.dispatchEvent(new CustomEvent('open-premium-modal'))
            // Navigation happens via the `to={item.href}` on the Link — no need to navigate manually
        }
        // If already shown today → just navigate (modal stays quiet)
    }
    // ⚡ Guard against double-tap on sign-out button causing UI freeze
    const [isSigningOut, setIsSigningOut] = useState(false)
    const { hasPendingUpdate, isApplyingUpdate, applyPendingUpdate } = useAppUpdate()

    // Activate App Shortcuts detection (PWA long-press shortcuts)
    useAppShortcut()
    // Prevent freeze after screen lock / app background (refresh session + query cache)
    usePageFocus()

    // Track User Activity & Auto-Heal
    useEffect(() => {
        if (user) {
            adminService.updateLastLogin(user.id)
            // Fire and forget auto-heal for timezone bug, accounts world normalization and mirror dedup
            import('@/services/dbHealer').then(m => {
                m.dbHealerService.healTimezoneBug(user.id)
                m.dbHealerService.healAccountsWorld(user.id)
                m.dbHealerService.healSubscriptionsWorld(user.id)
                m.dbHealerService.healDuplicateMirrorTransactions(user.id)
            })
        }
    }, [user])

    type NavItem = { name: string; href: string; icon: React.ElementType; premium?: boolean }

    const navigationFree: NavItem[] = [
        { name: 'Inicio', href: '/vista-general', icon: Home },
        { name: 'Actividad', href: '/transactions', icon: Receipt },
        { name: 'Cuentas y Tarjetas', href: '/accounts', icon: CreditCard },
        { name: 'Deudas y Préstamos', href: '/debts', icon: HandCoins },
        { name: 'Presupuestos', href: '/budgets', icon: PiggyBank },
        { name: 'Metas', href: '/goals', icon: Target },
        { name: 'Calendario Financiero', href: '/calendar', icon: CalendarClock },
        { name: 'Alertas y Recordatorios', href: '/recordatorios', icon: Bell },
        { name: 'Análisis', href: '/reports', icon: PieChart },
        { name: 'Invita y Gana', href: '#', icon: Gem },
    ]

    const navigationPremium: NavItem[] = [
        { name: 'Suscripciones y recurrentes', href: '/subscriptions', icon: Repeat, premium: true },
        { name: 'Impuestos', href: '/taxes', icon: Briefcase, premium: true },
        { name: 'Eventos', href: '/events', icon: Sparkles, premium: true },
        { name: 'Logros y Niveles', href: '/achievements', icon: Trophy, premium: true },
        { name: 'Lista de Compras', href: '/shopping', icon: ShoppingCart, premium: true },
    ]

    const navigation: NavItem[] = [
        ...navigationFree,
        ...navigationPremium,
        { name: 'Ayuda', href: '/help', icon: HelpCircle },
    ]

    const isControlaTodo = profile?.subscription_tier === 'controlatodo'

    // Feature filtering logic:
    // - Modo Práctico: Core items (Inicio, Actividad, Cuentas, Deudas, Presupuestos, Metas, Calendario, Análisis, Ayuda)
    // - Modo Experto: All modules unlocked
    const visibleNavigation = navigation.filter(item => {
        if (isControlaTodo && item.name === 'Invita y Gana') return false
        if (!isExpertMode) {
            const expertHrefs = ['/subscriptions', '/taxes', '/events', '/shopping', '/achievements']
            if (expertHrefs.includes(item.href)) return false
        }

        // En el mundo mancomunado, ocultamos funciones de negocios/impuestos o gamificación personal
        if (mode === 'joint' && (item.href === '/taxes' || item.href === '/achievements')) return false

        if (!item.premium) return true
        if (isPremium) return true
        if (hidePremiumLockUi) return false // Hide locked items in Play Store PWA (Option A)
        return true // Show locked items on web, iPhone, Chrome
    })

    const isAdminRoute = location.pathname.startsWith('/admin')

    return (
        <div className="h-[100dvh] overflow-hidden bg-gray-50 dark:bg-slate-950 flex transition-colors duration-300">
            {/* Mobile Sidebar Overlay */}
            {isMobileMenuOpen && !isAdminRoute && (
                <div
                    className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-40 lg:hidden"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar (Hidden on Admin Routes to allow full-screen Admin Command Center) */}
            {!isAdminRoute && (
            <aside className={cn(
                "fixed lg:static inset-y-0 left-0 z-50 w-64 flex-shrink-0 bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border-r border-gray-200/70 dark:border-white/10 transform transition-transform duration-200 lg:transform-none flex flex-col shadow-2xl lg:shadow-none",
                isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                {/* Header Logo */}
                <div className="flex h-20 items-center px-6 border-b border-gray-100 dark:border-slate-800/80">
                        <div className="h-10 w-10 flex items-center justify-center">
                            <img src="/logo-transparent.png" alt="ControlaT Logo" className="w-9 h-9 object-contain drop-shadow-sm" />
                        </div>
                        <span className="text-xl font-black tracking-tight font-outfit text-gray-900 dark:text-white">
                            Controla<span className="text-emerald-500">T</span>
                        </span>
                    <button
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="ml-auto lg:hidden text-gray-500 hover:text-gray-900 dark:hover:text-white p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Search Bar (Mobile Sidebar Drawer Only) */}
                <div className="px-4 py-3 lg:hidden">
                    <GlobalSearch />
                </div>

                {/* Navigation */}
                <nav className="flex-1 px-4 py-2 overflow-y-auto custom-scrollbar">

                    {mode === 'joint' && (
                        <div className="mb-4 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-2xl p-3.5 flex items-start gap-3 shadow-sm">
                            <div className="text-xl">🏠</div>
                            <div>
                                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 leading-tight">Mundo Mancomunado</p>
                                <p className="text-[10px] text-indigo-600/80 dark:text-indigo-400/80 mt-0.5 leading-tight">Viendo cuentas y gastos familiares</p>
                            </div>
                        </div>
                    )}

                    {/* Free Features Group */}
                    <div className="mb-2">
                        <p className="px-3 mb-1.5 text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Finanzas</p>
                        <div className="space-y-1">
                            {visibleNavigation.filter(i => !i.premium && i.href !== '/help').map((item) => {
                                const isActive = location.pathname === item.href || location.pathname === toWorldPath(item.href)
                                const panelAlertCounts: Record<string, number> = {
                                    '/debts': alertCounts.debts,
                                    '/subscriptions': alertCounts.subscriptions,
                                }
                                const alertCount = panelAlertCounts[item.href] || 0
                                return (
                                    <Link
                                        key={item.name}
                                        to={item.href === '#' ? '#' : toWorldPath(item.href)}
                                        id={`nav-item-${item.href.replace('/', '')}`}
                                        onClick={(e) => {
                                            if (item.name === 'Invita y Gana') {
                                                e.preventDefault()
                                                window.dispatchEvent(new CustomEvent('open-referral-modal'))
                                            }
                                            setIsMobileMenuOpen(false)
                                        }}
                                        className={cn(
                                            "group flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-200 relative",
                                            isActive
                                                ? "sidebar-active-glow text-emerald-700 dark:text-emerald-300 font-bold"
                                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                                        )}
                                    >
                                        <item.icon size={19} className={cn(
                                            "transition-colors duration-200 flex-shrink-0",
                                            isActive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200"
                                        )} />
                                        <span className="flex-1 truncate">{item.name}</span>
                                        {alertCount > 0 && (
                                            <span className="flex items-center justify-center w-5 h-5 text-[10px] font-bold bg-rose-500 text-white rounded-full shadow-md shadow-rose-500/30 animate-pulse">
                                                {alertCount > 9 ? '9+' : alertCount}
                                            </span>
                                        )}
                                    </Link>
                                )
                            })}
                        </div>
                    </div>

                    {/* Premium Features Group — hidden on mobile if free */}
                    {visibleNavigation.some(i => i.premium) && (
                        <div className="mt-4 mb-2">
                            <p className="px-3.5 mb-2 text-[10px] font-extrabold text-amber-500/90 dark:text-amber-400/80 uppercase tracking-widest flex items-center gap-1.5">
                                <Gem size={11} className="text-amber-500" />
                                Herramientas Premium
                            </p>
                            <div className="space-y-1">
                                {visibleNavigation.filter(i => i.premium).map((item) => {
                                    const isActive = location.pathname === item.href || location.pathname === toWorldPath(item.href)
                                    const isLocked = !isPremium
                                    const panelAlertCounts: Record<string, number> = {
                                        '/budgets': alertCounts.budgets,
                                        '/goals': alertCounts.goals
                                    }
                                    const alertCount = panelAlertCounts[item.href] || 0
                                    return (
                                        <Link
                                            key={item.name}
                                            to={toWorldPath(item.href)}
                                            id={`nav-item-${item.href.replace('/', '')}`}
                                            onClick={() => {
                                                // ✅ ALWAYS navigate — read-only mode is enforced inside each page
                                                // Modal 1x/day is handled by handlePremiumNavClick
                                                if (!isPremium) handlePremiumNavClick(item.href)
                                                else setIsMobileMenuOpen(false)
                                            }}
                                            className={cn(
                                                "group flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-200 relative",
                                                isActive
                                                    ? "sidebar-active-glow text-emerald-700 dark:text-emerald-300 font-bold"
                                                    : isLocked
                                                        ? "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100/50 dark:hover:bg-slate-800/40 cursor-pointer"
                                                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            <item.icon size={19} className={cn(
                                                "transition-colors duration-200 flex-shrink-0",
                                                isActive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200",
                                                isLocked && "grayscale opacity-40"
                                            )} />
                                            <span className="flex-1 truncate">{item.name}</span>
                                            {isLocked ? (
                                                <div className="p-1 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20">
                                                    <Lock size={11} fill="currentColor" />
                                                </div>
                                            ) : alertCount > 0 ? (
                                                <span className="flex items-center justify-center w-5 h-5 text-[10px] font-bold bg-rose-500 text-white rounded-full shadow-md shadow-rose-500/30 animate-pulse">
                                                    {alertCount > 9 ? '9+' : alertCount}
                                                </span>
                                            ) : null}
                                        </Link>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* Divider before bottom links */}
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800 space-y-0.5">

                        {/* Cuentas Compartidas / Pareja - Accesible para todos los usuarios */}
                        <Link
                            to={toWorldPath("/joint-account")}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={cn(
                                "group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 relative",
                                location.pathname === '/joint-account' || location.pathname === '/joint/joint-account'
                                    ? "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
                            )}
                        >
                            <Users size={18} className="flex-shrink-0" />
                            <span className="flex-1 truncate">Cuentas Compartidas / Pareja</span>
                            {!isPremium && !hidePremiumLockUi && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                    Todo 💎
                                </span>
                            )}
                        </Link>

                        {/* Configuración */}
                        <Link
                            to={toWorldPath("/profile")}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={cn(
                                "group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                                location.pathname === '/profile' || location.pathname === '/joint/profile'
                                    ? "bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300"
                                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
                            )}
                        >
                            <Settings size={18} className="text-gray-400 group-hover:text-gray-600 flex-shrink-0" />
                            <span className="flex-1">Perfil y Configuración</span>
                        </Link>

                        {/* Ayuda */}
                        <Link
                            to={toWorldPath("/help")}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={cn(
                                "group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                                location.pathname === '/help' || location.pathname === '/joint/help'
                                    ? "bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300"
                                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
                            )}
                        >
                            <HelpCircle size={18} className="text-gray-400 group-hover:text-gray-600 flex-shrink-0" />
                            <span className="flex-1">Ayuda</span>
                        </Link>

                        {/* ⭐ Planes button — COMPLIANCE RULES:
                            - PWA/TWA + Free: HIDDEN ENTIRELY (no upsell in mobile app)
                            - PWA/TWA + Premium: show "Mi Plan Premium" → opens modal (no pricing shown)
                            - Web + any: show full button */}
                        {hidePremiumLockUi && isPremium && (
                            // PWA + Premium: allow managing plan status (no pricing shown)
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMobileMenuOpen(false)
                                    window.dispatchEvent(new CustomEvent('open-premium-modal'))
                                }}
                                className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 border text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/30 hover:bg-emerald-50 dark:hover:bg-emerald-900/10"
                            >
                                <Gem size={18} className="flex-shrink-0" />
                                <span className="flex-1 text-left">Mi Suscripción 💎</span>
                            </button>
                        )}
                        {!hidePremiumLockUi && (
                            // Web: full upgrade/plan button for all users
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMobileMenuOpen(false)
                                    window.dispatchEvent(new CustomEvent('open-premium-modal'))
                                }}
                                className={cn(
                                    "group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 border",
                                    isPremium
                                        ? "text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/30 hover:bg-emerald-50 dark:hover:bg-emerald-900/10"
                                        : "text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/30 hover:bg-amber-50 dark:hover:bg-amber-900/10"
                                )}
                            >
                                <Gem size={18} className="flex-shrink-0" />
                                <span className="flex-1 text-left">{isPremium ? 'Mi Suscripción 💎' : 'Planes y Beneficios'}</span>
                                {!isPremium && (
                                    <span className="text-[9px] font-black bg-amber-500 text-white px-1.5 py-0.5 rounded-full uppercase tracking-wide">PRO</span>
                                )}
                            </button>
                        )}

                    </div>

                    {/* Admin Link - Only visible to Super Admins */}
                    {isAdmin && (
                        <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800">
                            <p className="px-3 mb-1.5 text-[10px] font-bold text-purple-400/60 uppercase tracking-widest">Admin</p>
                            <Link
                                to="/admin"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className={cn(
                                    "group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                                    location.pathname === '/admin'
                                        ? "bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300"
                                        : "text-gray-500 dark:text-gray-400 hover:bg-purple-50/50 dark:hover:bg-purple-900/10 hover:text-purple-700 dark:hover:text-purple-300"
                                )}
                            >
                                <ShieldCheck size={18} className={cn(
                                    "flex-shrink-0 transition-colors duration-200",
                                    location.pathname === '/admin' ? "text-purple-600" : "text-gray-400 group-hover:text-purple-500"
                                )} />
                                <span>Panel Admin</span>
                            </Link>
                        </div>
                    )}
                </nav>

                {/* Subscription Alert — Visible to all platforms (Accepted by Google Play) */}
                {!isAdmin && (
                    <SubscriptionAlert />
                )}

                {/* Footer Controls */}
                <div className="p-4 border-t border-gray-200/50 dark:border-white/5 mt-auto bg-gray-50/30 dark:bg-slate-900/30 backdrop-blur-sm">
                    {/* Privacy & Theme Toggles (Visible on Mobile Sidebar Drawer, hidden on Desktop TopBar) */}
                    <div className="flex items-center justify-between gap-1 mb-4 p-1.5 bg-gray-100/50 dark:bg-slate-800/50 rounded-2xl border border-gray-200/50 dark:border-white/5 lg:hidden">
                        {hasPendingUpdate && (
                            <button
                                onClick={async () => {
                                    const applied = await applyPendingUpdate()
                                    if (!applied) window.location.reload()
                                }}
                                className="w-9 h-9 flex items-center justify-center rounded-full bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all active:scale-90 shadow-sm hover:shadow-md animate-pulse"
                                aria-label="Aplicar actualización pendiente"
                                title="Nueva versión disponible. Clic para actualizar."
                            >
                                <div className="relative">
                                    <RefreshCw size={18} className={isApplyingUpdate ? 'animate-spin' : ''} />
                                    {!isApplyingUpdate && (
                                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-blue-500" />
                                    )}
                                </div>
                            </button>
                        )}
                        <PrivacyToggle />
                        <ModeToggle />
                    </div>

                    {/* Mode Toggle Switch (Modo Práctico / Modo Experto) */}
                    <div className="mb-3 p-2 rounded-2xl bg-gray-100/60 dark:bg-slate-800/60 border border-gray-200/50 dark:border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-2 pl-1">
                            <span className="text-sm">{isExpertMode ? '⚡' : '🟢'}</span>
                            <div className="text-left">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                                    {isExpertMode ? 'Modo Experto' : 'Modo Práctico'}
                                </p>
                                <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                                    {isExpertMode ? 'Herramientas Pro' : 'Vista Rápida'}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => toggleExpertMode(!isExpertMode)}
                            className={cn(
                                "px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all shadow-sm active:scale-95",
                                isExpertMode
                                    ? "bg-purple-600 hover:bg-purple-500 text-white"
                                    : "bg-emerald-600 hover:bg-emerald-500 text-white"
                            )}
                        >
                            Cambiar
                        </button>
                    </div>

                    <UserProfileCard user={user} />

                    <div className="mb-2 lg:hidden">
                        <InstallPWA />
                    </div>

                    <button
                        disabled={isSigningOut}
                        onClick={async () => {
                            if (isSigningOut) return
                            setIsSigningOut(true)
                            try {
                                await signOut()
                            } catch {
                                setIsSigningOut(false)
                            }
                        }}
                        className="flex w-full items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors border border-transparent hover:border-red-100 dark:hover:border-red-900/30 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        <LogOut size={18} className={isSigningOut ? 'animate-spin' : ''} />
                        {isSigningOut ? 'Cerrando...' : 'Cerrar Sesión'}
                    </button>
                </div>
            </aside>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 bg-transparent transition-colors duration-300 overflow-hidden relative">
                {/* Header Mobile (Hidden on Admin) */}
                {!isAdminRoute && (
                    <header className="h-16 lg:hidden flex-shrink-0 flex items-center justify-between px-4 border-b border-gray-200/50 dark:border-white/5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl z-30 sticky top-0">
                        {/* Izquierda: hamburguesa (alineada con el sidebar) + logo */}
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setIsMobileMenuOpen(true)}
                                className="p-2 -ml-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors active:scale-95"
                                aria-label="Abrir menú"
                            >
                                <Menu size={24} />
                            </button>
                            <div className="flex items-center gap-2">
                                <div className="h-8 w-8 flex items-center justify-center">
                                    <img src="/logo-transparent.png" alt="ControlaT Logo" className="w-full h-full object-contain drop-shadow-sm" />
                                </div>
                                <span className="font-bold text-base text-gray-900 dark:text-white font-outfit">Controla<span className="text-emerald-500">T</span></span>
                            </div>
                        </div>
                        {/* Derecha: acciones contextuales */}
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => window.dispatchEvent(new CustomEvent('open-global-search'))}
                                className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors active:scale-95"
                                aria-label="Buscar"
                            >
                                <Search size={22} />
                            </button>
                            <OfflinePendingBadge />
                            <NotificationCenter />
                        </div>
                    </header>
                )}

                {/* Header Desktop (Hidden on Admin to allow Admin header) */}
                {!isAdminRoute && (
                    <header className="hidden lg:flex h-16 flex-shrink-0 items-center justify-between px-8 border-b border-gray-200/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl z-30 sticky top-0">
                        <div className="flex items-center gap-4">
                            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 shadow-sm">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                Sincronizado en Vivo
                            </span>
                            <span className="text-xs text-slate-400 dark:text-slate-500">•</span>
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                {isExpertMode ? 'Modo Experto Activado ⚡' : 'Modo Práctico 🟢'}
                            </span>
                        </div>

                        <div className="flex items-center gap-3">
                            <GlobalSearch />
                            <div className="h-5 w-[1px] bg-gray-200 dark:bg-slate-800" />
                            <OfflinePendingBadge />
                            <NotificationCenter />
                            <PrivacyToggle />
                            <ModeToggle />
                        </div>
                    </header>
                )}

                <main
                    id="app-main-scroll"
                    className={cn(
                        "flex-1 overflow-y-auto overflow-x-hidden scroll-smooth relative z-0 overscroll-y-contain",
                        isAdminRoute ? "p-0" : "p-4 lg:p-8"
                    )}
                >
                    {!isAdminRoute && <OfflineBanner />}
                    {!isAdminRoute && <AnnouncementBanner />}

                    <div className={cn(isAdminRoute ? "w-full" : "max-w-[1500px] mx-auto pb-28 lg:pb-32")}>
                        <Outlet />
                    </div>

                    {!isAdminRoute && <div className="h-8" />}
                </main>

                {/* Floating Action Button (Hidden on Admin to prevent overlapping controls) */}
                {!isAdminRoute && (
                    <div className="">
                        <FloatingActionMenu
                            onAddTransaction={() => window.dispatchEvent(new CustomEvent('open-transaction-modal'))}
                            onTransfer={() => window.dispatchEvent(new CustomEvent('open-transfer-modal'))}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}

function AnnouncementBanner() {
    const [announcement, setAnnouncement] = useState<Announcement | null>(null)
    const [visible, setVisible] = useState(true)

    useEffect(() => {
        adminService.getActiveAnnouncement().then(setAnnouncement)
    }, [])

    if (!announcement || !visible) return null

    const bgColors = {
        info: 'bg-blue-600 dark:bg-blue-500',
        warning: 'bg-yellow-500 dark:bg-yellow-600',
        success: 'bg-emerald-600 dark:bg-emerald-500'
    }

    const icons = {
        info: <Info size={18} className="text-white" />,
        warning: <AlertTriangle size={18} className="text-white" />,
        success: <CheckCircle size={18} className="text-white" />
    }

    return (
        <div className={`mb-6 rounded-xl shadow-lg p-4 flex items-center justify-between text-white animate-in slide-in-from-top-4 duration-300 ${bgColors[announcement.type as keyof typeof bgColors] || bgColors.info}`}>
            <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-full">
                    {icons[announcement.type as keyof typeof icons] || icons.info}
                </div>
                <div>
                    <p className="font-bold text-sm uppercase tracking-wider opacity-90">Anuncio</p>
                    <p className="font-medium">{announcement.message}</p>
                </div>
            </div>
            <button
                onClick={() => setVisible(false)}
                className="p-1 hover:bg-white/20 rounded-full transition-colors"
                aria-label="Cerrar anuncio"
            >
                <X size={20} />
            </button>
        </div>
    )
}

