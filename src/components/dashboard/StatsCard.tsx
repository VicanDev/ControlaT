import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PrivacyMask } from '../ui/PrivacyMask'


interface StatsCardProps {
    title: string
    amount: number | string
    icon: LucideIcon
    variant: 'default' | 'income' | 'expense' | 'amber' | 'purple'
    currency?: string // Added for explicit multi-currency support (v5.3)
    trend?: {
        value: number
        label: string
        isPercentage?: boolean
    }
    breakdown?: Record<string, number>
    className?: string
    /** Móvil / columnas estrechas: padding y tipografía menos pesados (ej. ingresos/gastos en 2 columnas) */
    compact?: boolean
    onClick?: () => void
}

import { useCurrency } from '../../context/CurrencyContext'

export function StatsCard({ title, amount, icon: Icon, variant, trend, breakdown, className, currency, compact = false, onClick }: StatsCardProps) {
    const { format: formatMoney, formatExplicit } = useCurrency()

    const variants = {
        default: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-xl shadow-emerald-500/20 border border-emerald-400/30',
        income: 'glass-card-glow border-t-4 border-t-emerald-500 border-x border-b border-slate-200/80 dark:border-white/10 shadow-xl shadow-emerald-500/5',
        expense: 'glass-card-glow border-t-4 border-t-rose-500 border-x border-b border-slate-200/80 dark:border-white/10 shadow-xl shadow-rose-500/5',
        amber: 'glass-card-glow border-t-4 border-t-amber-500 border-x border-b border-slate-200/80 dark:border-white/10 shadow-xl shadow-amber-500/5',
        purple: 'glass-card-glow border-t-4 border-t-indigo-500 border-x border-b border-slate-200/80 dark:border-white/10 shadow-xl shadow-indigo-500/5',
    }

    const iconVariants = {
        default: 'bg-white/20 text-white shadow-inner',
        income: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm',
        expense: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-sm',
        amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-sm',
        purple: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shadow-sm',
    }

    const isDefault = variant === 'default';

    return (
        <div 
            onClick={onClick}
            className={cn(
                "rounded-3xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl group relative overflow-hidden",
                onClick && "cursor-pointer active:scale-[0.98]",
                compact ? "p-5 sm:p-6" : "p-6 sm:p-7",
                variants[variant]
            )}
        >
            {/* Background Gradients for Default */}
            {isDefault && (
                <>
                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -mr-32 -mt-32 transition-opacity group-hover:opacity-70" />
                    <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -ml-32 -mb-32 transition-opacity group-hover:opacity-70" />
                </>
            )}

            <div className={`relative z-10 ${className}`}>
                <div className={cn("flex items-center justify-between", compact ? "mb-2 sm:mb-4" : "mb-4")}>
                    <div className={cn("rounded-2xl backdrop-blur-sm", compact ? "p-2 sm:p-3" : "p-3", iconVariants[variant])}>
                        <Icon size={compact ? 20 : 24} />
                    </div>
                    {trend && (
                        <span className={cn(
                            "text-xs font-medium px-2.5 py-1 rounded-full border",
                            isDefault
                                ? "bg-white/10 border-white/20 text-white"
                                : trend.value >= 0
                                    ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                    : "bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800 text-red-700 dark:text-red-300"
                        )}>
                            {trend.value > 0 ? '+' : ''}{trend.value} {trend.label}
                        </span>
                    )}
                </div>
                <div>
                    <p className={cn("font-medium mb-1", compact ? "text-xs sm:text-sm" : "text-sm", isDefault ? "text-blue-100" : "text-gray-500 dark:text-gray-400")}>
                        {title}
                    </p>
                    <h3 className={cn("font-bold tracking-tight", compact ? "text-xl sm:text-2xl md:text-3xl" : "text-3xl", isDefault ? "text-white" : "text-gray-900 dark:text-white")}>
                        {typeof amount === 'number' ? (
                            <PrivacyMask>
                                {currency ? formatExplicit(amount, currency as any) : formatMoney(amount)}
                            </PrivacyMask>
                        ) : (
                            amount
                        )}
                    </h3>

                    {/* Multi-Currency Breakdown */}
                    {breakdown && Object.keys(breakdown).length > 0 && (
                        <div className={cn(
                            "mt-3 pt-3 border-t flex flex-wrap gap-2",
                            isDefault ? "border-white/10" : "border-gray-100 dark:border-slate-800"
                        )}>
                            {Object.entries(breakdown).filter(([_, val]) => val !== 0).map(([code, val]) => {
                                const dotColor = 
                                    code === 'USD' ? 'bg-emerald-400' :
                                    code === 'EUR' ? 'bg-blue-400' :
                                    code === 'PEN' ? 'bg-amber-400' :
                                    code === 'BOB' ? 'bg-teal-400' :
                                    code === 'ARS' ? 'bg-sky-400' :
                                    code === 'CLP' ? 'bg-rose-400' :
                                    code === 'COP' ? 'bg-orange-400' :
                                    code === 'MXN' ? 'bg-emerald-500' :
                                    code === 'BRL' ? 'bg-green-400' :
                                    'bg-indigo-400'

                                return (
                                    <div key={code} className={cn(
                                        "flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border",
                                        isDefault 
                                            ? "bg-white/10 border-white/15 text-white" 
                                            : "bg-slate-50 dark:bg-slate-800/80 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-200 shadow-xs"
                                    )}>
                                        <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", dotColor)} />
                                        <span className="opacity-90">{code}</span>
                                        <span className="font-mono font-bold tracking-tight">
                                            <PrivacyMask>{formatExplicit(val, code as any)}</PrivacyMask>
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
