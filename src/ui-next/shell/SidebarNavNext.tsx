import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Home, Receipt, BarChart2, CreditCard, HandCoins, CalendarClock, Settings, UserCircle, PiggyBank, Target, RefreshCw, ShoppingCart, Sparkles, Briefcase, Trophy, HelpCircle, Users, Lock, LogOut, Gem } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorld } from '@/context/WorldContext'
import { useProfile } from '@/context/ProfileContext'
import { useAuth } from '@/context/AuthContext'
import { useAlertCounts } from '@/hooks/useAlertCounts'
import { usePlatform } from '@/context/PlatformContext'
import { useState } from 'react'
import { todayLocal } from '@/utils/dateParser'

type NavItem = {
    name: string
    href: string
    icon: React.ElementType
    premium?: boolean
    badgeText?: string
    onClickEvent?: string
}

type NavGroup = {
    title: string
    items: NavItem[]
}

export function SidebarNavNext() {
    const location = useLocation()
    const navigate = useNavigate()
    const { toWorldPath, mode } = useWorld()
    const { isPremium, isExpertMode, toggleExpertMode, profile } = useProfile()
    const { user, signOut } = useAuth()
    const { counts: alertCounts } = useAlertCounts()
    const { hidePremiumLockUi } = usePlatform()
    const [isSigningOut, setIsSigningOut] = useState(false)

    const isControlaTodo = profile?.subscription_tier === 'controlatodo'

    const handlePremiumNavClick = (href: string) => {
        if (isPremium) return
        const today = todayLocal()
        const storageKey = `premium_modal_shown_${today}_${href}`
        if (!localStorage.getItem(storageKey)) {
            localStorage.setItem(storageKey, '1')
            window.dispatchEvent(new CustomEvent('open-premium-modal'))
        }
    }

    const expertOnlyRoutes = ['/subscriptions', '/shopping', '/events', '/taxes']

    // Definición de grupos de navegación
    const navGroups: NavGroup[] = [
        {
            title: 'Principal',
            items: [
                { name: 'Inicio', href: '/vista-general', icon: Home },
                { name: 'Actividad', href: '/transactions', icon: Receipt },
                { name: 'Cuentas y Tarjetas', href: '/accounts', icon: CreditCard },
                { name: 'Deudas y Préstamos', href: '/debts', icon: HandCoins },
                { name: 'Análisis', href: '/reports', icon: BarChart2 },
                { name: 'Cuentas Compartidas / Pareja', href: '/joint-account', icon: Users, premium: true, badgeText: isControlaTodo ? undefined : 'Todo 💎' },
            ]
        },
        {
            title: 'Planificación',
            items: [
                { name: 'Presupuestos', href: '/budgets', icon: PiggyBank },
                { name: 'Suscripciones y recurrentes', href: '/subscriptions', icon: RefreshCw, premium: true },
                { name: 'Calendario Financiero', href: '/calendar', icon: CalendarClock },
                { name: 'Metas', href: '/goals', icon: Target },
            ]
        },
        {
            title: 'Organización',
            items: [
                { name: 'Lista de Compras', href: '/shopping', icon: ShoppingCart, premium: true },
                { name: 'Eventos Especiales', href: '/events', icon: Sparkles, premium: true },
                { name: 'Impuestos', href: '/taxes', icon: Briefcase, premium: true },
                { name: 'Invita y Gana', href: '#', icon: Gem, onClickEvent: 'open-referral-modal' },
            ]
        },
        {
            title: 'Sistema y Ayuda',
            items: [
                { name: 'Logros', href: '/achievements', icon: Trophy, premium: true },
                { name: 'Perfil y Configuración', href: '/profile', icon: Settings },
                { name: 'Ayuda', href: '/help', icon: HelpCircle },
            ]
        }
    ]

    const handleSignOut = async () => {
        if (isSigningOut) return
        setIsSigningOut(true)
        try {
            await signOut()
            navigate('/login', { replace: true })
        } catch (error) {
            setIsSigningOut(false)
        }
    }

    const isTabActive = (href: string) => {
        if (href === '/vista-general') {
            return location.pathname === '/vista-general' || location.pathname === '/joint/vista-general' || location.pathname === '/' || location.pathname === '/joint'
        }
        return location.pathname.startsWith(href) || location.pathname.startsWith(`/joint${href}`)
    }

    return (
        <aside className="hidden md:flex flex-col w-64 h-full bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-white/5 relative z-50">
            {/* Header / Logo */}
            <div className="p-6 pb-4">
                <div className="flex items-center gap-3">
                    <img src="/logo-transparent.png" alt="ControlaT" className="w-8 h-8 object-contain drop-shadow-sm" />
                    <span className="text-xl font-black tracking-tight dark:text-white font-outfit">Controla<span className="text-emerald-500">T</span></span>
                </div>
            </div>

            {/* World Indicator (Joint) */}
            {mode === 'joint' && (
                <div className="px-4 mb-4">
                    <div className="bg-primary-500/10 border border-primary-500/20 rounded-xl p-3 flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-primary-500 animate-pulse" />
                        <div>
                            <p className="text-[10px] font-bold text-primary-600 dark:text-primary-400 uppercase tracking-widest">Cuenta mancomunada</p>
                            <p className="text-[9px] text-primary-500/70">Activo</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Navigation Section */}
            <nav className="flex-1 px-3 space-y-6 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 dark:scrollbar-thumb-slate-800 pb-4">
                {navGroups.map((group) => {
                    const visibleItems = group.items.filter(item => {
                        if (isControlaTodo && item.name === 'Invita y Gana') return false
                        if (hidePremiumLockUi && !isPremium && item.premium) return false
                        if (!isExpertMode && expertOnlyRoutes.includes(item.href)) return false
                        return true
                    })

                    if (visibleItems.length === 0) return null

                    return (
                        <div key={group.title} className="space-y-1">
                            <p className="px-3 mb-2 text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                                {group.title}
                            </p>
                            <div className="space-y-0.5">
                                {visibleItems.map((item) => {
                                    const active = isTabActive(item.href)
                                    // En modo PWA/Play Store nunca mostramos candados: los items se ven libres
                                    const isLocked = item.premium && !isPremium
                                    const showLock = isLocked && !hidePremiumLockUi

                                    return (
                                        <Link
                                            key={item.name}
                                            id={item.href !== '#' ? `nav-item-${item.href.replace('/', '')}` : undefined}
                                            to={item.href === '#' ? '#' : toWorldPath(item.href)}
                                            onClick={(e: React.MouseEvent) => {
                                                if (item.onClickEvent) {
                                                    e.preventDefault()
                                                    window.dispatchEvent(new CustomEvent(item.onClickEvent))
                                                } else if (item.premium) {
                                                    handlePremiumNavClick(item.href)
                                                }
                                            }}
                                            className={cn(
                                                "flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all group",
                                                active 
                                                    ? "bg-primary-500/10 text-primary-600 dark:text-primary-400" 
                                                    : showLock
                                                        ? "text-gray-400 dark:text-gray-500 opacity-60 cursor-pointer"
                                                        : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800/50 hover:text-gray-900 dark:hover:text-white"
                                            )}
                                        >
                                            <item.icon size={18} className={cn(active ? "text-primary-500" : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300")} />
                                            <span className="truncate flex-1">{item.name}</span>
                                            {item.badgeText && !hidePremiumLockUi && (
                                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                                                    {item.badgeText}
                                                </span>
                                            )}
                                            {showLock && <Lock size={12} className="text-amber-500/70" />}
                                            {item.href === '/debts' && alertCounts.debts > 0 && (
                                                <span className="ml-auto flex items-center justify-center w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full">
                                                    {alertCounts.debts}
                                                </span>
                                            )}
                                        </Link>
                                    )
                                })}
                            </div>
                        </div>
                    )
                })}
            </nav>

            {/* Footer Actions: Premium & Logout */}
            <div className="px-3 py-3 space-y-2 border-t border-gray-100 dark:border-slate-800">
                {/* Modo Experto Switch */}
                <button
                    onClick={() => toggleExpertMode(!isExpertMode)}
                    className={cn(
                        "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all border",
                        isExpertMode
                            ? "bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/40"
                            : "bg-gray-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-gray-200/50 dark:border-white/5"
                    )}
                >
                    <div className="flex items-center gap-2">
                        <span>{isExpertMode ? "⚡" : "🟢"}</span>
                        <span>{isExpertMode ? "Modo Experto" : "Modo Práctico"}</span>
                    </div>
                    <div className={cn(
                        "w-8 h-4 rounded-full transition-colors relative flex items-center p-0.5",
                        isExpertMode ? "bg-purple-600" : "bg-slate-300 dark:bg-slate-600"
                    )}>
                        <div className={cn(
                            "w-3 h-3 rounded-full bg-white transition-transform",
                            isExpertMode ? "translate-x-4" : "translate-x-0"
                        )} />
                    </div>
                </button>

                {/* 🚫 COMPLIANCE: Hidden for free users in PWA/TWA — no upsell in mobile app
                    - PWA/TWA + Free: invisible (no button)
                    - PWA/TWA + Premium: show plan status only
                    - Web + any: show full button */}
                {!(hidePremiumLockUi && !isPremium) && (
                    <button
                        onClick={() => window.dispatchEvent(new CustomEvent('open-premium-modal'))}
                        className={cn(
                            "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all border shadow-sm",
                            isPremium
                                ? "bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/40"
                                : "bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 text-amber-700 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/30 hover:shadow-md hover:border-amber-300"
                        )}
                    >
                        <Gem size={15} className={isPremium ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"} />
                        <span className="flex-1 text-left">{isPremium ? 'Mi Suscripción 💎' : 'Planes y Beneficios'}</span>
                        {!isPremium && <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase shadow-xs">Pro</span>}
                    </button>
                )}

                <button
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/10 transition-all border border-transparent hover:border-rose-100 dark:hover:border-rose-900/20 disabled:opacity-50"
                >
                    <LogOut size={15} />
                    <span>{isSigningOut ? 'Cerrando...' : 'Cerrar sesión'}</span>
                </button>
            </div>


            {/* Profile Section */}
            <div className="p-4 bg-gray-50/50 dark:bg-slate-900/50 border-t border-gray-100 dark:border-slate-800">
                <div className="flex items-center gap-3 p-2 rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-gray-100 dark:border-white/5">
                    <div className="w-9 h-9 rounded-full bg-primary-500/20 flex items-center justify-center text-primary-600 dark:text-primary-400 font-bold overflow-hidden border border-primary-500/10">
                        {profile?.avatar_url ? (
                            <img src={profile.avatar_url} className="w-full h-full object-cover" alt="" />
                        ) : (
                            <UserCircle size={22} />
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate dark:text-white">{profile?.full_name || (user?.user_metadata as { full_name?: string } | undefined)?.full_name || user?.email?.split('@')[0]}</p>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate font-semibold">
                            {profile?.subscription_tier === 'controlatodo' 
                                ? 'Plan ControlaTodo 💎' 
                                : isPremium 
                                    ? 'Plan Pro 👑' 
                                    : 'Plan Básico'}
                        </p>
                    </div>
                </div>
            </div>
        </aside>
    )
}
