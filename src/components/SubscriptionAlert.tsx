import { Link } from 'react-router-dom'
import { useProfile } from '@/context/ProfileContext'
import { useIsPWA } from '@/hooks/useIsPWA'
import { differenceInDays, endOfDay } from 'date-fns'
import { AlertCircle, Crown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorld } from '@/context/WorldContext'
import { usePlan } from '@/hooks/usePlan'

export function SubscriptionAlert() {
    const { profile } = useProfile()
    const isPWA = useIsPWA()

    if (!profile?.is_premium || !profile.subscription_end_date) return null

    const expiryDate = endOfDay(new Date(profile.subscription_end_date))
    const today = new Date()

    const daysLeft = differenceInDays(expiryDate, today)
    const isExpiringSoon = daysLeft <= 7 && daysLeft >= 0
    const isGracePeriod = daysLeft < 0

    if (!isExpiringSoon && !isGracePeriod) return null
    const renewMessage = encodeURIComponent(`Hola! 👋 Quiero renovar mi plan Premium de ControlaT. Mi correo es: ${profile.email || '...'}`)
    const whatsappUrl = `https://wa.me/51977908954?text=${renewMessage}`

    const AlertContent = (
        <div className={`border rounded-2xl p-3 relative overflow-hidden group transition-all hover:scale-[1.02] cursor-pointer ${isGracePeriod
            ? 'bg-rose-50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-800/30'
            : 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30'
            }`}>
            <div className={`absolute -right-4 -top-4 rotate-12 group-hover:rotate-6 transition-transform ${isGracePeriod ? 'text-rose-500/10 dark:text-rose-500/5' : 'text-amber-500/10 dark:text-amber-500/5'
                }`}>
                <Crown size={60} />
            </div>

            <div className="flex items-start gap-3 relative z-10">
                <div className={`${isGracePeriod ? 'text-rose-600 dark:text-rose-500' : 'text-amber-600 dark:text-amber-500'} mt-0.5`}>
                    <AlertCircle size={18} className="animate-pulse" />
                </div>
                <div>
                    <p className={`text-xs font-bold ${isGracePeriod ? 'text-rose-800 dark:text-rose-400' : 'text-amber-800 dark:text-amber-400'}`}>
                        {isGracePeriod
                            ? 'Prueba gratuita finalizada'
                            : (daysLeft === 0 ? '⚠️ Tu período de prueba vence hoy' : `Tu período de prueba vence pronto`)}
                    </p>
                    <p className={`text-[10px] mt-0.5 leading-snug ${isGracePeriod ? 'text-rose-700/80 dark:text-rose-500/80' : 'text-amber-700/80 dark:text-amber-500/80'}`}>
                        {isGracePeriod
                            ? 'Activa tu plan para seguir disfrutando de Premium.'
                            : (daysLeft === 0
                                ? 'Activa tu plan antes de que expire tu prueba.'
                                : `Te quedan ${daysLeft} días. Activa tu plan para no perder el acceso.`)}
                    </p>
                </div>
            </div>
        </div>
    )

    if (isPWA) {
        return (
            <div className="px-4 pb-2">
                {AlertContent}
            </div>
        )
    }

    if (isGracePeriod) {
        return (
            <div className="px-4 pb-2">
                <a href={whatsappUrl} target="_blank" rel="noreferrer">
                    {AlertContent}
                </a>
            </div>
        )
    }

    return (
        <div className="px-4 pb-2">
            <Link to="/premium">
                {AlertContent}
            </Link>
        </div>
    )
}

export function UserProfileCard({ user }: { user: any }) {
    const { profile, isPremium, isInherited, isAdmin } = useProfile()
    const { isControlaTodo, isPro } = usePlan()
    const { toWorldPath } = useWorld()
    // const isPWA = useIsPWA()

    const daysLeft = profile?.subscription_end_date
        ? differenceInDays(new Date(profile.subscription_end_date), new Date())
        : 0

    const displayName = profile?.full_name?.trim() || (user?.user_metadata as { full_name?: string } | undefined)?.full_name?.trim() || user?.email?.split('@')[0] || 'Usuario'

    return (
        <Link
            to={toWorldPath("/profile")}
            className={cn(
                "block p-4 rounded-2xl border transition-all duration-300 relative overflow-hidden group mb-3 shadow-sm hover:shadow-md",
                isPremium
                    ? "bg-gradient-to-br from-indigo-600/10 to-blue-600/10 border-indigo-500/20 dark:border-indigo-400/20 hover:border-indigo-500/40"
                    : "bg-white dark:bg-slate-800/50 border-gray-100 dark:border-slate-800 hover:border-primary-200 dark:hover:border-primary-800"
            )}
        >
            {/* Premium Glow Effect */}
            {isPremium && (
                <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-500/10 rounded-full blur-2xl -mr-8 -mt-8 group-hover:bg-indigo-500/20 transition-colors" />
            )}

            <div className="flex items-center gap-3 relative z-10">
                <div className={cn(
                    "h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm transition-transform group-hover:scale-105",
                    isPremium
                        ? "bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-lg shadow-indigo-500/20"
                        : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-slate-700"
                )}>
                    {displayName.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-950 dark:text-white truncate transition-colors">
                        {displayName}
                    </p>

                    <div className="flex flex-center gap-1.5 mt-0.5 min-w-0">
                        {isAdmin ? (
                            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                <Crown size={10} /> Admin Premium
                            </span>
                        ) : isControlaTodo ? (
                            <div className="flex flex-col items-start min-w-0">
                                <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">
                                    <Crown size={10} className="text-purple-500 fill-purple-500" /> ControlaTodo 💎
                                </span>
                                {isInherited ? (
                                    <span className="text-[10px] text-purple-500 dark:text-purple-300 font-bold mt-0.5 whitespace-nowrap bg-purple-500/10 px-1.5 rounded-md">
                                        Beneficio de Pareja 👥
                                    </span>
                                ) : (
                                    daysLeft > 0 && (
                                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5 whitespace-nowrap">
                                            {daysLeft} días restantes
                                        </span>
                                    )
                                )}
                            </div>
                        ) : isPro ? (
                            <div className="flex flex-col items-start min-w-0">
                                <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                    <Crown size={10} className="text-amber-500 fill-amber-500" /> Pro ⚡
                                </span>
                                {daysLeft > 0 && (
                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5 whitespace-nowrap">
                                        {daysLeft} días restantes
                                    </span>
                                )}
                            </div>
                        ) : (
                            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-widest">Plan Básico ⚪</span>
                        )}
                    </div>
                </div>
            </div>
        </Link>
    )
}
