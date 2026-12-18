import { useMemo } from 'react'
import { cn } from '../../lib/utils'
import { useCurrency } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { roundToCent } from '../../utils/math'
import { Wallet, TrendingUp, AlertTriangle, AlertOctagon, CheckCircle2 } from 'lucide-react'
import type { Budget } from '../../types'

interface BudgetSummaryCardProps {
    budgets: Budget[]
    isJointWorld?: boolean
    className?: string
}

interface CurrencySummary {
    currency: CurrencyCode
    totalLimit: number
    totalSpent: number
    percentage: number
    remaining: number
    isOverLimit: boolean
    isWarning: boolean
    count: number
}

const CURRENCY_NAMES: Record<string, { name: string; flag: string }> = {
    PEN: { name: 'Soles', flag: '🇵🇪' },
    USD: { name: 'Dólares', flag: '🇺🇸' },
    EUR: { name: 'Euros', flag: '🇪🇺' },
    MXN: { name: 'Pesos MX', flag: '🇲🇽' },
    COP: { name: 'Pesos COP', flag: '🇨🇴' },
    CLP: { name: 'Pesos CLP', flag: '🇨🇱' },
    ARS: { name: 'Pesos ARS', flag: '🇦🇷' },
    BOB: { name: 'Bolivianos', flag: '🇧🇴' },
    DOP: { name: 'Pesos DOP', flag: '🇩🇴' },
    CRC: { name: 'Colones', flag: '🇨🇷' },
    GTQ: { name: 'Quetzales', flag: '🇬🇹' },
    HNL: { name: 'Lempiras', flag: '🇭🇳' },
    NIO: { name: 'Córdobas', flag: '🇳🇮' },
    PYG: { name: 'Guaraníes', flag: '🇵🇾' },
    UYU: { name: 'Pesos UYU', flag: '🇺🇾' },
    BRL: { name: 'Reales', flag: '🇧🇷' },
    GBP: { name: 'Libras', flag: '🇬🇧' },
    CAD: { name: 'Dólar CAD', flag: '🇨🇦' },
    JPY: { name: 'Yenes', flag: '🇯🇵' },
    CHF: { name: 'Francos', flag: '🇨🇭' },
    CNY: { name: 'Yuanes', flag: '🇨🇳' },
    AUD: { name: 'Dólar AUD', flag: '🇦🇺' },
    VES: { name: 'Bolívares', flag: '🇻🇪' },
    PAB: { name: 'Balboas', flag: '🇵🇦' },
}

export function BudgetSummaryCard({ budgets, isJointWorld = false, className }: BudgetSummaryCardProps) {
    const { formatExplicit } = useCurrency()

    const summaries = useMemo<CurrencySummary[]>(() => {
        if (!budgets || budgets.length === 0) return []

        const groups = new Map<CurrencyCode, { totalLimit: number; totalSpent: number; count: number }>()

        budgets.forEach(b => {
            const cur = ((b.currency || 'PEN').trim().toUpperCase()) as CurrencyCode
            const current = groups.get(cur) || { totalLimit: 0, totalSpent: 0, count: 0 }
            groups.set(cur, {
                totalLimit: current.totalLimit + roundToCent(b.amount || 0),
                totalSpent: current.totalSpent + roundToCent(b.spent || 0),
                count: current.count + 1
            })
        })

        return Array.from(groups.entries()).map(([currency, data]) => {
            const totalLimit = roundToCent(data.totalLimit)
            const totalSpent = roundToCent(data.totalSpent)
            const remaining = roundToCent(Math.max(0, totalLimit - totalSpent))
            const percentage = totalLimit > 0 ? Math.min((totalSpent / totalLimit) * 100, 100) : 0
            const isOverLimit = totalSpent > totalLimit
            const isWarning = !isOverLimit && percentage >= 80

            return {
                currency,
                totalLimit,
                totalSpent,
                percentage,
                remaining,
                isOverLimit,
                isWarning,
                count: data.count
            }
        })
    }, [budgets])

    if (summaries.length === 0) return null

    // Caso 1: Una sola moneda (Vista destacada hero)
    if (summaries.length === 1) {
        const item = summaries[0]
        const currencyMeta = CURRENCY_NAMES[item.currency] || { name: item.currency, flag: '🌐' }
        const progressColorClass = item.isOverLimit
            ? 'bg-rose-500'
            : item.isWarning
                ? 'bg-amber-500'
                : 'bg-emerald-500'

        const statusTextColor = item.isOverLimit
            ? 'text-rose-600 dark:text-rose-400'
            : item.isWarning
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'

        return (
            <div
                className={cn(
                    "relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all duration-300",
                    "bg-gradient-to-br from-white/80 via-white/50 to-white/30 dark:from-slate-900/80 dark:via-slate-900/50 dark:to-slate-900/30",
                    "border border-gray-100 dark:border-white/10 shadow-sm backdrop-blur-xl",
                    className
                )}
            >
                {/* Background Accent Glow */}
                <div
                    className={cn(
                        "absolute -top-24 -right-24 w-60 h-60 rounded-full blur-3xl opacity-20 pointer-events-none",
                        isJointWorld ? "bg-indigo-500" : "bg-blue-500"
                    )}
                />

                <div className="relative z-10 space-y-4">
                    {/* Header: Title + Currency Chip */}
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                            <div className={cn(
                                "p-2 rounded-xl text-white shadow-md",
                                isJointWorld ? "bg-indigo-600 shadow-indigo-500/20" : "bg-blue-600 shadow-blue-500/20"
                            )}>
                                <Wallet size={16} />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-400">
                                    Resumen General del Mes
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs">{currencyMeta.flag}</span>
                                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                        {currencyMeta.name} ({item.currency})
                                    </span>
                                    <span className="text-[10px] text-gray-400 font-medium">
                                        • {item.count} {item.count === 1 ? 'categoría' : 'categorías'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Status Badge */}
                        <div className={cn(
                            "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border",
                            item.isOverLimit
                                ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/40"
                                : item.isWarning
                                    ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/40"
                                    : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40"
                        )}>
                            {item.isOverLimit ? (
                                <><AlertOctagon size={12} /> Excedido</>
                            ) : item.isWarning ? (
                                <><AlertTriangle size={12} /> Alerta (≥80%)</>
                            ) : (
                                <><CheckCircle2 size={12} /> En Límite</>
                            )}
                        </div>
                    </div>

                    {/* Main Stats Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                        {/* 1. Gastado */}
                        <div className="bg-gray-50/70 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-gray-100/80 dark:border-white/5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-400">
                                Gastado Real
                            </span>
                            <div className={cn("text-xl sm:text-2xl font-black tracking-tight mt-0.5", statusTextColor)}>
                                <PrivacyMask>{formatExplicit(item.totalSpent, item.currency)}</PrivacyMask>
                            </div>
                            <span className="text-[10px] text-gray-400 font-medium">
                                de {formatExplicit(item.totalLimit, item.currency)} límite
                            </span>
                        </div>

                        {/* 2. Disponible */}
                        <div className="bg-gray-50/70 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-gray-100/80 dark:border-white/5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-400">
                                Disponible
                            </span>
                            <div className="text-xl sm:text-2xl font-black tracking-tight text-gray-900 dark:text-white mt-0.5">
                                <PrivacyMask>{formatExplicit(item.remaining, item.currency)}</PrivacyMask>
                            </div>
                            <span className="text-[10px] text-gray-400 font-medium">
                                {item.isOverLimit ? '0.00 por sobregiro' : 'para gastar este mes'}
                            </span>
                        </div>

                        {/* 3. Consumido */}
                        <div className="bg-gray-50/70 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-gray-100/80 dark:border-white/5">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-400">
                                    Consumo Global
                                </span>
                                <span className={cn("text-xs font-black", statusTextColor)}>
                                    {Math.round(item.percentage)}%
                                </span>
                            </div>
                            {/* Progress Bar inside 3rd box */}
                            <div className="w-full bg-gray-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden mt-2">
                                <div
                                    className={cn("h-full rounded-full transition-all duration-500", progressColorClass)}
                                    style={{ width: `${Math.min(item.percentage, 100)}%` }}
                                />
                            </div>
                            <span className="text-[10px] text-gray-400 font-medium mt-1.5 block">
                                Límite total: {formatExplicit(item.totalLimit, item.currency)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Caso 2: Múltiples monedas (Desglose segregado ordenado)
    return (
        <div
            className={cn(
                "relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all duration-300",
                "bg-gradient-to-br from-white/80 via-white/50 to-white/30 dark:from-slate-900/80 dark:via-slate-900/50 dark:to-slate-900/30",
                "border border-gray-100 dark:border-white/10 shadow-sm backdrop-blur-xl",
                className
            )}
        >
            <div className="space-y-4">
                {/* Header */}
                <div className="flex items-center gap-2">
                    <div className={cn(
                        "p-2 rounded-xl text-white shadow-md",
                        isJointWorld ? "bg-indigo-600 shadow-indigo-500/20" : "bg-blue-600 shadow-blue-500/20"
                    )}>
                        <TrendingUp size={16} />
                    </div>
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-400">
                            Resumen General por Moneda
                        </span>
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                            Desglose independiente de tus presupuestos
                        </h3>
                    </div>
                </div>

                {/* Grid of currencies */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {summaries.map(item => {
                        const currencyMeta = CURRENCY_NAMES[item.currency] || { name: item.currency, flag: '🌐' }
                        const progressColorClass = item.isOverLimit
                            ? 'bg-rose-500'
                            : item.isWarning
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'

                        const statusTextColor = item.isOverLimit
                            ? 'text-rose-600 dark:text-rose-400'
                            : item.isWarning
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'

                        return (
                            <div
                                key={item.currency}
                                className="bg-gray-50/70 dark:bg-slate-800/50 p-4 rounded-2xl border border-gray-100/80 dark:border-white/5 space-y-3"
                            >
                                {/* Currency Title & Percentage */}
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-base">{currencyMeta.flag}</span>
                                        <span className="text-xs font-bold text-gray-900 dark:text-white">
                                            {currencyMeta.name} ({item.currency})
                                        </span>
                                        <span className="text-[10px] text-gray-400">
                                            • {item.count} cat.
                                        </span>
                                    </div>
                                    <span className={cn("text-xs font-black", statusTextColor)}>
                                        {Math.round(item.percentage)}%
                                    </span>
                                </div>

                                {/* Progress Bar */}
                                <div className="w-full bg-gray-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                                    <div
                                        className={cn("h-full rounded-full transition-all duration-500", progressColorClass)}
                                        style={{ width: `${Math.min(item.percentage, 100)}%` }}
                                    />
                                </div>

                                {/* Numbers Breakdown */}
                                <div className="flex items-center justify-between text-xs pt-1">
                                    <div>
                                        <span className="text-[10px] text-gray-400 block font-medium">Gastado:</span>
                                        <span className={cn("font-bold", statusTextColor)}>
                                            <PrivacyMask>{formatExplicit(item.totalSpent, item.currency)}</PrivacyMask>
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="text-[10px] text-gray-400 block font-medium">Límite:</span>
                                        <span className="font-bold text-gray-700 dark:text-gray-300">
                                            <PrivacyMask>{formatExplicit(item.totalLimit, item.currency)}</PrivacyMask>
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[10px] text-gray-400 block font-medium">Disponible:</span>
                                        <span className="font-bold text-gray-900 dark:text-white">
                                            <PrivacyMask>{formatExplicit(item.remaining, item.currency)}</PrivacyMask>
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
