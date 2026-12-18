import type { ElementType } from 'react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
    LayoutDashboard,
    Receipt,
    PieChart,
    CreditCard,
    HandCoins,
    CalendarClock,
    Bell,
    PiggyBank,
    Briefcase,
    Target,
    Sparkles,
    Trophy,
    ShoppingCart,
    HelpCircle,
    Users,
    ChevronRight,
    Lock,
    Gem,
    UserCircle,
    ListChecks,
    ShieldCheck,
    LogOut,
    ExternalLink,
    Settings,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useProfile } from '@/context/ProfileContext'
import { usePlatform } from '@/context/PlatformContext'
import { generateSessionHandoffUrl } from '@/config/platform'
import { useAlertCounts } from '@/hooks/useAlertCounts'
import { todayLocal } from '@/utils/dateParser'
import { cn } from '@/lib/utils'
import { ScreenHeader } from '../components/ScreenHeader'
import { PrivacyToggle } from '@/components/PrivacyToggle'
import { ModeToggle } from '@/components/ModeToggle'
import { useReadOnlyPremiumAccess } from '@/hooks/useReadOnlyPremiumAccess'

import { useWorld } from '@/context/WorldContext'

type NavItem = { name: string; href: string; icon: ElementType; premium?: boolean; color?: string; onClickEvent?: string }

const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200/50 dark:border-blue-800/30',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/30',
    rose: 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border-rose-200/50 dark:border-rose-800/30',
    sky: 'bg-sky-50 dark:bg-sky-900/20 text-sky-600 dark:text-sky-400 border-sky-200/50 dark:border-sky-800/30',
    amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border-amber-200/50 dark:border-amber-800/30',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border-purple-200/50 dark:border-purple-800/30',
    teal: 'bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400 border-teal-200/50 dark:border-teal-800/30',
    indigo: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-200/50 dark:border-indigo-800/30',
    orange: 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 border-orange-200/50 dark:border-orange-800/30',
}

const navigationFree: NavItem[] = [
    { name: 'Vista General', href: '/vista-general', icon: LayoutDashboard, color: 'blue' },
    { name: 'Transacciones', href: '/transactions', icon: Receipt, color: 'emerald' },
    { name: 'Cuentas y Tarjetas', href: '/accounts', icon: CreditCard, color: 'sky' },
    { name: 'Deudas y Préstamos', href: '/debts', icon: HandCoins, color: 'rose' },
    { name: 'Presupuestos', href: '/budgets', icon: PiggyBank, color: 'emerald' },
    { name: 'Metas', href: '/goals', icon: Target, color: 'sky' },
    { name: 'Calendario Financiero', href: '/calendar', icon: CalendarClock, color: 'orange' },
    { name: 'Alertas y Recordatorios', href: '/recordatorios', icon: Bell, color: 'amber' },
    { name: 'Análisis', href: '/reports', icon: PieChart, color: 'indigo' },
    { name: 'Invita y Gana', href: '#', icon: Gem, color: 'emerald', onClickEvent: 'open-referral-modal' },
]

const navigationPremium: NavItem[] = [
    { name: 'Suscripciones y recurrentes', href: '/subscriptions', icon: CalendarClock, premium: true, color: 'purple' },
    { name: 'Impuestos', href: '/taxes', icon: Briefcase, premium: true, color: 'rose' },
    { name: 'Eventos Especiales', href: '/events', icon: Sparkles, premium: true, color: 'fuchsia' },
    { name: 'Logros y Niveles', href: '/achievements', icon: Trophy, premium: true, color: 'purple' },
    { name: 'Lista de Compras', href: '/shopping', icon: ShoppingCart, premium: true, color: 'teal' },
]

function NavLinkRow({
    item,
    isActive,
    alertCount,
    isLocked,
    showLock = true,
    readOnly = false,
    onPremiumNav,
    toWorldPath,
}: {
    item: NavItem
    isActive: boolean
    alertCount: number
    isLocked: boolean
    showLock?: boolean
    readOnly?: boolean
    onPremiumNav: () => void
    toWorldPath: (path: string) => string
}) {
    const Icon = item.icon
    return (
        <Link
            to={toWorldPath(item.href)}
            onClick={(e) => {
                if (item.onClickEvent) {
                    e.preventDefault()
                    window.dispatchEvent(new CustomEvent(item.onClickEvent))
                } else if (isLocked && item.premium && !readOnly) {
                    onPremiumNav()
                }
            }}
            className={cn(
                'group px-4 py-3.5 flex items-center gap-4 rounded-2xl border transition-all duration-300',
                isActive
                    ? 'bg-primary-50/80 dark:bg-primary-900/15 border-primary-200/50 dark:border-primary-500/20 ring-1 ring-primary-500/20'
                    : 'bg-white dark:bg-slate-900 border-gray-100 dark:border-white/5 hover:shadow-md hover:-translate-y-0.5',
                isLocked && showLock && !isActive && 'opacity-90'
            )}
        >
            <div
                className={cn(
                    'flex-shrink-0 h-11 w-11 rounded-2xl flex items-center justify-center border transition-transform duration-300',
                    isActive
                        ? 'bg-primary-50 dark:bg-primary-900/25 text-primary-600 dark:text-primary-400 border-primary-200/40 dark:border-primary-500/20'
                        : item.color && colorMap[item.color]
                            ? colorMap[item.color]
                            : 'bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-gray-400 border-gray-100 dark:border-white/5',
                    isLocked && showLock && 'grayscale opacity-50'
                )}
            >
                <Icon size={20} strokeWidth={2} />
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-bold text-[15px] tracking-tight text-gray-900 dark:text-white truncate">{item.name}</div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
                {alertCount > 0 && (
                    <span className="flex items-center justify-center min-w-[1.25rem] h-5 px-1 text-[10px] font-bold bg-red-500 text-white rounded-full">
                        {alertCount > 9 ? '9+' : alertCount}
                    </span>
                )}
                {readOnly ? (
                    <span className="text-[9px] font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400 whitespace-nowrap">
                        Lectura
                    </span>
                ) : isLocked && showLock ? (
                    <div className="p-1 rounded-md bg-amber-500/10 text-amber-500">
                        <Lock size={11} fill="currentColor" />
                    </div>
                ) : (
                    <ChevronRight size={18} className="text-gray-300 dark:text-gray-600 flex-shrink-0" />
                )}
            </div>
        </Link>
    )
}

export default function MoreNext() {
    const location = useLocation()
    const navigate = useNavigate()
    const { isPremium, isExpertMode, toggleExpertMode, isAdmin, profile } = useProfile()
    const { session, signOut } = useAuth()
    const { hidePremiumLockUi } = usePlatform()
    const { readOnlyPremium } = useReadOnlyPremiumAccess()
    const [isSigningOut, setIsSigningOut] = useState(false)
    const { counts: alertCounts } = useAlertCounts()
    const { toWorldPath } = useWorld()

    const isControlaTodo = profile?.subscription_tier === 'controlatodo'
    const navigation: NavItem[] = [...navigationFree, ...navigationPremium]

    const handlePremiumNavClick = (href: string) => {
        if (isPremium) return
        const today = todayLocal()
        const storageKey = `premium_modal_shown_${today}_${href}`
        if (!localStorage.getItem(storageKey)) {
            localStorage.setItem(storageKey, '1')
            window.dispatchEvent(new CustomEvent('open-premium-modal'))
        }
    }

    const panelAlertCounts: Record<string, number> = {
        '/debts': alertCounts.debts,
        '/subscriptions': alertCounts.subscriptions,
        '/budgets': alertCounts.budgets,
        '/goals': alertCounts.goals,
    }

    const isPwaFreeUser = hidePremiumLockUi && !isPremium
    const expertOnlyRoutes = ['/debts', '/subscriptions', '/calendar', '/goals', '/shopping', '/events', '/taxes']

    const filterItems = (items: NavItem[]) =>
        items.filter(i => {
            if (isControlaTodo && i.name === 'Invita y Gana') return false
            if (isPwaFreeUser && i.premium) return false
            if (!isExpertMode && expertOnlyRoutes.includes(i.href)) return false
            return true
        })

    const navGroups: { title: string; items: NavItem[] }[] = [
        {
            title: 'Finanzas',
            items: filterItems(navigation.filter(i => ['/accounts', '/debts'].includes(i.href)))
        },
        {
            title: 'Planificación',
            items: filterItems(navigation.filter(i => ['/budgets', '/subscriptions', '/calendar', '/goals'].includes(i.href)))
        },
        {
            title: 'Organización',
            items: filterItems(navigation.filter(i => ['/shopping', '/events', '/taxes'].includes(i.href)))
        },
        {
            title: 'Sistema y Ayuda',
            items: filterItems([
                ...navigation.filter(i => ['/achievements'].includes(i.href)),
                { name: 'Perfil y Configuración', href: '/profile', icon: UserCircle, color: 'blue' },
                // 🚫 COMPLIANCE: Hide 'Funciones y Planes' for free users in mobile app
                ...(!isPwaFreeUser ? [{ name: 'Funciones y Planes', href: '/funciones-y-planes', icon: ListChecks, color: 'indigo' } as NavItem] : []),
                { name: 'Centro de Ayuda', href: '/help', icon: HelpCircle, color: 'rose' },
            ])
        }
    ].filter(g => g.items.length > 0) // Ocultar grupos que quedaron vacíos

    return (
        <div className="pb-8">
            <ScreenHeader title="Más" subtitle="Toda la potencia de ControlaT organizada." />

            <div className="space-y-6">
                {/* Selector de Experiencia: Modo Básico vs Experto */}
                <section aria-label="Modo de Interfaz">
                    <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-white/5 flex items-center justify-between gap-4 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center text-lg",
                                isExpertMode ? "bg-purple-100 dark:bg-purple-900/30 text-purple-600" : "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600"
                            )}>
                                {isExpertMode ? "⚡" : "🟢"}
                            </div>
                            <div>
                                <h4 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                                    {isExpertMode ? "Modo Experto Activo" : "Modo Práctico Activo"}
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {isExpertMode ? "Todas las herramientas profesionales visibles" : "Interfaz práctica para el registro del día a día"}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => toggleExpertMode(!isExpertMode)}
                            className={cn(
                                "relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                                isExpertMode ? "bg-purple-600" : "bg-slate-300 dark:bg-slate-700"
                            )}
                        >
                            <span
                                className={cn(
                                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
                                    isExpertMode ? "translate-x-5" : "translate-x-0"
                                )}
                            />
                        </button>
                    </div>
                </section>

                {/* Herramientas (Quick Access) */}
                <section aria-label="Herramientas rápidas">
                    <p className="px-1 mb-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                        Herramientas Rápidas
                    </p>
                    <div className="flex items-center justify-between gap-1 p-1.5 bg-gray-100/50 dark:bg-slate-800/50 rounded-2xl border border-gray-200/50 dark:border-white/5">
                        <PrivacyToggle variant="colorful" />
                        <ModeToggle variant="colorful" />
                    </div>
                </section>

                {/* Grupos Dinámicos */}
                {navGroups.map((group) => (
                    <section key={group.title}>
                        <p className="px-1 mb-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                            {group.title}
                        </p>
                        <div className="space-y-2">
                        {group.items.map((item) => {
                                // 🚫 COMPLIANCE: In PWA/TWA, free users never see premium items
                                // Not even without the lock — they are completely removed from the UI
                                if (hidePremiumLockUi && !isPremium && item.premium) return null

                                const locked = !isPremium && !!item.premium && !readOnlyPremium
                                const finalActive = location.pathname === item.href || location.pathname === toWorldPath(item.href)
                                return (
                                    <NavLinkRow
                                        key={item.href}
                                        item={item}
                                        isActive={finalActive}
                                        alertCount={panelAlertCounts[item.href] || 0}
                                        isLocked={locked}
                                        showLock={!hidePremiumLockUi}
                                        readOnly={readOnlyPremium}
                                        onPremiumNav={() => handlePremiumNavClick(item.href)}
                                        toWorldPath={toWorldPath}
                                    />
                                )
                            })}
                        </div>
                    </section>
                ))}

                {/* Footer Actions */}
                <div className="pt-2 space-y-4">
                    <Link
                        to={toWorldPath('/joint-account')}
                        className={cn(
                            'group px-4 py-3.5 flex items-center gap-4 rounded-2xl border transition-all duration-300',
                            location.pathname.includes('/joint-account')
                                ? 'bg-primary-50/80 dark:bg-primary-900/15 border-primary-200/50 dark:border-primary-500/20'
                                : 'bg-white dark:bg-slate-900 border-gray-100 dark:border-white/5 shadow-sm'
                        )}
                    >
                        <div
                            className={cn(
                                'flex-shrink-0 h-11 w-11 rounded-2xl flex items-center justify-center border bg-violet-50 dark:bg-violet-900/20 border-violet-200/50 dark:border-violet-800/30 text-violet-600 dark:text-violet-400'
                            )}
                        >
                            <Users size={20} />
                        </div>
                        <div className="flex-1 min-w-0 font-bold text-[15px] text-gray-900 dark:text-white">Cuenta mancomunada</div>
                        {!isPremium && !hidePremiumLockUi && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                Todo 💎
                            </span>
                        )}
                        <ChevronRight size={18} className="text-gray-300 dark:text-gray-600" />
                    </Link>

                    <div className="grid grid-cols-1 gap-3">
                        {/* 🚫 COMPLIANCE: No 'Hazte Premium' button for free users in PWA/TWA */}
                        {/* Instead, we use the 'Trojan Horse' bridge: 'Administrar mi cuenta' */}
                        {hidePremiumLockUi && !isPremium ? (
                            <a
                                href={generateSessionHandoffUrl(session?.access_token, session?.refresh_token, '/premium')}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full h-14 flex items-center gap-3 px-4 rounded-2xl text-sm font-semibold border text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800/30 bg-white dark:bg-slate-900 shadow-sm transition-all active:scale-95 group"
                            >
                                <div className="h-9 w-9 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center border border-slate-200/50 dark:border-white/5 group-hover:bg-primary-50 dark:group-hover:bg-primary-900/20 transition-colors">
                                    <Settings size={18} className="text-slate-500 dark:text-slate-400 group-hover:text-primary-600 dark:group-hover:text-primary-400" />
                                </div>
                                <span className="flex-1 text-left">Administrar mi cuenta</span>
                                <ExternalLink size={14} className="text-slate-400 opacity-50" />
                            </a>
                        ) : !hidePremiumLockUi && !isPremium && (
                            <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('open-premium-modal'))}
                                className="w-full h-14 flex items-center gap-3 px-4 rounded-2xl text-sm font-semibold border text-amber-700 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/30 bg-white dark:bg-slate-900 shadow-sm"
                            >
                                <Gem size={20} className="flex-shrink-0 text-amber-500" />
                                <span className="flex-1 text-left font-bold">Planes y Beneficios</span>
                                <span className="text-[9px] font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white px-2 py-0.5 rounded-full uppercase shadow-xs">PRO</span>
                            </button>
                        )}
                        {/* Status for premium users on mobile app */}
                        {hidePremiumLockUi && isPremium && (
                            <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('open-premium-modal'))}
                                className="w-full h-14 flex items-center gap-3 px-4 rounded-2xl text-sm font-semibold border text-emerald-700 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/30 bg-white dark:bg-slate-900 shadow-sm"
                            >
                                <Gem size={20} className="flex-shrink-0 text-emerald-500" />
                                <span className="flex-1 text-left font-bold">Mi Suscripción 💎</span>
                            </button>
                        )}
                        {/* Web standard button */}
                        {!hidePremiumLockUi && isPremium && (
                            <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('open-premium-modal'))}
                                className="w-full h-14 flex items-center gap-3 px-4 rounded-2xl text-sm font-semibold border text-emerald-700 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/30 bg-white dark:bg-slate-900 shadow-sm"
                            >
                                <Gem size={20} className="flex-shrink-0 text-emerald-500" />
                                <span className="flex-1 text-left font-bold">Mi Suscripción 💎</span>
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={isSigningOut}
                            onClick={async () => {
                                if (isSigningOut) return
                                setIsSigningOut(true)
                                try {
                                    await signOut()
                                    navigate('/login', { replace: true })
                                } catch {
                                    setIsSigningOut(false)
                                }
                            }}
                            className={cn(
                                'w-full h-14 flex items-center gap-4 px-4 transition-colors rounded-2xl text-left border shadow-sm',
                                'bg-white dark:bg-slate-900 border-rose-100 dark:border-red-900/20 text-rose-600 dark:text-rose-400',
                                'disabled:opacity-60 disabled:cursor-not-allowed'
                            )}
                        >
                            <LogOut size={20} />
                            <div className="flex-1 min-w-0 font-bold text-[15px]">
                                {isSigningOut ? 'Cerrando…' : 'Cerrar sesión'}
                            </div>
                        </button>
                    </div>
                </div>

                {isAdmin && (
                    <section>
                        <p className="px-1 mb-2 text-[10px] font-bold text-purple-400/80 uppercase tracking-widest">Admin</p>
                        <Link
                            to="/admin"
                            className={cn(
                                'group px-4 py-3.5 flex items-center gap-4 rounded-2xl border transition-all duration-300',
                                location.pathname.startsWith('/admin')
                                    ? 'bg-purple-50/80 dark:bg-purple-900/20 border-purple-200/50 dark:border-purple-500/20'
                                    : 'bg-white dark:bg-slate-900 border-gray-100 dark:border-white/5 shadow-sm'
                            )}
                        >
                            <ShieldCheck size={20} className="text-purple-600 dark:text-purple-400 flex-shrink-0" />
                            <div className="flex-1 font-bold text-[15px] text-gray-900 dark:text-white">Panel admin</div>
                            <ChevronRight size={18} className="text-gray-300 dark:text-gray-600" />
                        </Link>
                    </section>
                )}
            </div>
        </div>
    )
}
