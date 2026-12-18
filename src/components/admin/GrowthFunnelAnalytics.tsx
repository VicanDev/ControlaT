import { useEffect, useState } from 'react'
import { adminService } from '@/services/admin'
import { GROWTH_FUNNEL_EVENTS, ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import { TrendingUp, Users, CheckCircle, Receipt, Crown, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

const FUNNEL_LABELS: Record<string, { label: string; icon: React.ElementType }> = {
    [ANALYTICS_EVENTS.SIGNUP]: { label: 'Registros', icon: Users },
    [ANALYTICS_EVENTS.ONBOARDING_COMPLETE]: { label: 'Onboarding completo', icon: CheckCircle },
    [ANALYTICS_EVENTS.ACTIVATION_FIRST_TRANSACTION]: { label: 'Primera transacción', icon: Receipt },
    [ANALYTICS_EVENTS.PREMIUM_ACTIVATED]: { label: 'Premium activado', icon: Crown },
}

export function GrowthFunnelAnalytics() {
    const [counts7, setCounts7] = useState<Array<{ name: string; count: number; label: string; icon: React.ElementType }>>([])
    const [counts30, setCounts30] = useState<Array<{ name: string; count: number; label: string; icon: React.ElementType }>>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false
        adminService.getGrowthFunnelSummary()
            .then((data) => {
                if (cancelled) return
                const d7 = data?.days_7 ?? {}
                const d30 = data?.days_30 ?? {}
                setCounts7(
                    GROWTH_FUNNEL_EVENTS.map((name) => ({
                        name,
                        count: Number(d7[name] ?? 0),
                        ...FUNNEL_LABELS[name],
                    }))
                )
                setCounts30(
                    GROWTH_FUNNEL_EVENTS.map((name) => ({
                        name,
                        count: Number(d30[name] ?? 0),
                        ...FUNNEL_LABELS[name],
                    }))
                )
            })
            .catch((err) => {
                console.error('Growth funnel:', err)
                toast.error('No se pudo cargar el funnel. ¿Aplicaste la migración analytics_events_funnel?')
                if (!cancelled) {
                    const empty = GROWTH_FUNNEL_EVENTS.map((name) => ({
                        name,
                        count: 0,
                        ...FUNNEL_LABELS[name],
                    }))
                    setCounts7(empty)
                    setCounts30(empty)
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })
        return () => { cancelled = true }
    }, [])

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="animate-spin text-primary-500" size={32} />
            </div>
        )
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                    <TrendingUp className="text-indigo-600 dark:text-indigo-400" size={24} />
                </div>
                <div>
                    <h2 className="text-xl font-black text-gray-900 dark:text-white">Funnel de Crecimiento</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Últimos 7 y 30 días. Basado en eventos de analytics.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-6">Últimos 7 días</h3>
                    <div className="space-y-4">
                        {counts7.map(({ name, label, icon: Icon, count }, idx) => (
                            <div
                                key={name}
                                className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-700/50"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-white dark:bg-slate-700 text-gray-500 text-xs font-black">
                                        {idx + 1}
                                    </span>
                                    <Icon size={18} className="text-gray-400" />
                                    <span className="font-bold text-gray-900 dark:text-white">{label}</span>
                                </div>
                                <span className="text-2xl font-black text-gray-900 dark:text-white tabular-nums">{count}</span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-6">Últimos 30 días</h3>
                    <div className="space-y-4">
                        {counts30.map(({ name, label, icon: Icon, count }, idx) => (
                            <div
                                key={name}
                                className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-700/50"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-white dark:bg-slate-700 text-gray-500 text-xs font-black">
                                        {idx + 1}
                                    </span>
                                    <Icon size={18} className="text-gray-400" />
                                    <span className="font-bold text-gray-900 dark:text-white">{label}</span>
                                </div>
                                <span className="text-2xl font-black text-gray-900 dark:text-white tabular-nums">{count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border border-amber-200/60 dark:border-amber-800/40 bg-amber-50/80 dark:bg-amber-950/20 p-4">
                <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
                    Datos en <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">analytics_events</code>
                    : RPC <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">track_event</code> (app autenticada),
                    trigger en <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">auth.users</code> (signup)
                    y en <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">transactions</code> (primera tx).
                    Panel usa <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">admin_growth_funnel_summary</code>.
                </p>
            </div>
        </div>
    )
}
