import { cn } from '../../lib/utils'
import { useCurrency } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { roundToCent } from '../../utils/math'
import { useWorld } from '../../context/WorldContext'
import { useAuth } from '../../context/AuthContext'
import { User, Users } from 'lucide-react'
import type { Budget } from '../../types'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface BudgetCardProps {
    budget: Budget
    profiles?: Array<{ id: string; full_name: string | null }> | null
    onClick: () => void
}

export function BudgetCard({ budget, profiles, onClick }: BudgetCardProps) {
    const { user } = useAuth()
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const { formatExplicit } = useCurrency()
    const budgetCurrency = (budget.currency || 'PEN') as CurrencyCode
    const amount = roundToCent(budget.amount)
    const spent = roundToCent(budget.spent || 0)
    const percentage = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0
    const isOverLimit = spent > amount

    // Status: verde <85%, amarillo 85-100%, rojo >100%
    const isWarning = !isOverLimit && percentage >= 85
    const statusColor = isOverLimit ? "red" : isWarning ? "amber" : "emerald"

    const remaining = roundToCent(Math.max(0, amount - spent))

    const isMine = budget.user_id === user?.id
    const ownerProfile = profiles?.find(p => p.id === budget.user_id)
    const ownerName = isMine
        ? (ownerProfile?.full_name?.split(' ')[0] || user?.user_metadata?.full_name?.split(' ')[0] || 'Tú')
        : (ownerProfile?.full_name?.split(' ')[0] || 'Pareja')

    return (
        <div
            onClick={onClick}
            className="group relative overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl rounded-3xl p-6 transition-all duration-300 cursor-pointer hover:-translate-y-1 hover:shadow-2xl hover:shadow-blue-500/10 border border-gray-100 dark:border-white/5"
        >
            {/* Gradient Border/Glow Effect on Hover */}
            <div className={cn(
                "absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-3xl",
                isJointWorld 
                    ? "bg-gradient-to-br from-indigo-500/5 via-blue-500/5 to-indigo-500/5 border border-indigo-500/20"
                    : "bg-gradient-to-br from-purple-500/5 via-fuchsia-500/5 to-purple-500/5 border border-purple-500/20"
            )} />

            <div className="relative z-10 flex justify-between items-start mb-6">
                <div className="flex items-center gap-4">
                    <div className={cn(
                        "h-14 w-14 rounded-2xl flex items-center justify-center text-3xl shadow-sm transition-transform group-hover:scale-110 duration-300",
                        "bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 shadow-inner"
                    )}>
                        {getCategoryEmoji(budget.category?.icon)}
                    </div>
                    <div>
                        <h4 className="font-black text-gray-900 dark:text-white text-lg tracking-tight flex flex-wrap items-center gap-2">
                            {budget.category?.name}
                            <div className="flex flex-wrap gap-1">
                                {isJointWorld && (budget.world === 'joint' ? (
                                    <span className="shrink-0 text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 px-2 py-0.5 rounded-full inline-flex items-center gap-1 border border-indigo-200 dark:border-indigo-800">
                                        <Users size={10} /> Compartido
                                    </span>
                                ) : (
                                    <span className={cn(
                                        "shrink-0 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full inline-flex items-center gap-1 border",
                                        isMine
                                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                                            : "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                                    )}>
                                        <User size={10} /> {ownerName}
                                    </span>
                                ))}
                                {/* Identificador de Mes para Visibilidad Atemporal */}
                                <span className="shrink-0 text-[10px] font-black uppercase tracking-wider bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-400 px-2 py-0.5 rounded-full inline-flex items-center gap-1 border border-gray-200 dark:border-white/5">
                                    {new Date(budget.month + 'T00:00:00').toLocaleDateString('es-ES', { month: 'short', year: '20' !== budget.month.substring(2,4) ? 'numeric' : undefined })}
                                </span>
                            </div>
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                            <span className={cn(
                                "text-[10px] font-black px-2 py-0.5 rounded-lg uppercase tracking-wider border",
                                isOverLimit
                                    ? "bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-900/30"
                                    : isWarning
                                        ? "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-900/30"
                                        : "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/30"
                            )}>
                                {isOverLimit ? "Límite excedido" : isWarning ? "Riesgo de exceder" : "Bajo control"}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="text-right">
                    <p className={`font-black text-2xl tracking-tighter ${isOverLimit ? 'text-rose-600 dark:text-rose-400' : 'text-gray-900 dark:text-white'}`}>
                        <PrivacyMask>{formatExplicit(remaining, budgetCurrency)}</PrivacyMask>
                    </p>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Disponible</p>
                </div>
            </div>

            <div className="relative z-10 space-y-4">
                {/* Visual Progress Header */}
                <div className="flex justify-between items-end">
                    <div className="space-y-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Progreso mensual</span>
                        <span className={`text-lg font-black tracking-tight ${isOverLimit ? 'text-rose-600' : 'text-slate-700 dark:text-slate-200'}`}>
                            {percentage.toFixed(0)}%
                        </span>
                    </div>
                </div>

                {/* Main Progress Bar Layered */}
                <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/50 rounded-full overflow-hidden shadow-inner p-1">
                    <div className="h-full w-full rounded-full bg-white dark:bg-slate-900 overflow-hidden">
                        <div
                            className={cn(
                                "h-full rounded-full transition-all duration-1000 ease-out relative shadow-sm",
                                statusColor === 'red' ? "bg-gradient-to-r from-rose-500 to-rose-600 shadow-rose-500/20" :
                                    statusColor === 'amber' ? "bg-gradient-to-r from-amber-400 to-amber-500 shadow-amber-500/20" :
                                        "bg-gradient-to-r from-emerald-400 to-emerald-500 shadow-emerald-500/20"
                            )}
                            style={{ width: `${percentage}%` }}
                        >
                            {/* Animated Shine Effect */}
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
                        </div>
                    </div>
                </div>

                {/* Detailed Footer Metrics */}
                <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="bg-white/50 dark:bg-slate-800/30 rounded-2xl p-3 border border-gray-100 dark:border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Monto Límite</span>
                        <p className="font-bold text-slate-700 dark:text-slate-300">
                            <PrivacyMask>{formatExplicit(amount, budgetCurrency)}</PrivacyMask>
                        </p>
                    </div>
                    <div className={cn(
                        "rounded-2xl p-3 border",
                        isOverLimit
                            ? "bg-rose-50/50 dark:bg-rose-900/20 border-rose-100 dark:border-rose-900/10"
                            : "bg-white/50 dark:bg-slate-800/30 border-gray-100 dark:border-white/5"
                    )}>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Total Gastado</span>
                        <p className={cn(
                            "font-bold",
                            isOverLimit ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-300"
                        )}>
                            <PrivacyMask>{formatExplicit(spent, budgetCurrency)}</PrivacyMask>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}
