import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, AlertTriangle, CheckCircle, Flame, User, Users } from 'lucide-react'
import { Card } from '../ui/Card'
import { useCurrency } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { roundToCent } from '../../utils/math'
import { useWorld } from '../../context/WorldContext'
import { useAuth } from '../../context/AuthContext'
import { cn } from '../../lib/utils'
import type { Budget } from '../../types'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface BudgetListItemProps {
    budget: Budget
    profiles?: Array<{ id: string; full_name: string | null }> | null
    onClick: () => void
}

export function BudgetListItem({ budget, profiles, onClick }: BudgetListItemProps) {
    const { user } = useAuth()
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const { formatExplicit } = useCurrency()
    const budgetCurrency = (budget.currency || 'PEN') as CurrencyCode
    const [isExpanded, setIsExpanded] = useState(false)

    const amount = roundToCent(budget.amount)
    const spent = roundToCent(budget.spent || 0)
    const percentage = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0
    const remaining = roundToCent(Math.max(0, amount - spent))
    const isOverLimit = spent > amount
    const isWarning = !isOverLimit && percentage >= 85

    const isMine = budget.user_id === user?.id
    const ownerProfile = profiles?.find(p => p.id === budget.user_id)
    const ownerName = isMine 
        ? (ownerProfile?.full_name?.split(' ')[0] || user?.user_metadata?.full_name?.split(' ')[0] || 'Tú')
        : (ownerProfile?.full_name?.split(' ')[0] || 'Pareja')

    return (
        <Card className="overflow-hidden bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 transition-all duration-200">
            {/* Header - Always Visible */}
            <div
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-4 flex items-center justify-between cursor-pointer active:bg-gray-50 dark:active:bg-slate-800/50 select-none"
            >
                <div className="flex items-center gap-3">
                    {/* Status Indicator Bar */}
                    <div className={`w-1 h-10 rounded-full ${isOverLimit ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                        }`} />

                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-slate-800 flex items-center justify-center text-lg">
                            {getCategoryEmoji(budget.category?.icon)}
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h4 className="font-bold text-gray-900 dark:text-white text-base flex items-center gap-2">
                                    {budget.category?.name}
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
                                </h4>
                                {isOverLimit && (
                                    <span className="flex items-center gap-1 text-[10px] font-bold bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full">
                                        <AlertTriangle size={10} /> Excedido
                                    </span>
                                )}
                            </div>
                            {!isExpanded && (
                                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                    <span>{percentage.toFixed(0)}% uso</span>
                                    <div className="h-1.5 w-16 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full ${isOverLimit ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                            style={{ width: `${Math.min(percentage, 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-right">
                        <p className={`font-bold text-base ${isOverLimit ? 'text-red-600' : 'text-gray-900 dark:text-white'}`}>
                            <PrivacyMask>{formatExplicit(remaining, budgetCurrency)}</PrivacyMask>
                        </p>
                        {isExpanded && (
                            <p className="text-[10px] text-gray-400">Disponible</p>
                        )}
                    </div>
                    <motion.div
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="text-gray-400"
                    >
                        <ChevronDown size={20} />
                    </motion.div>
                </div>
            </div>

            {/* Expanded Body */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="px-4 pb-4 pt-0 space-y-4 border-t border-gray-50 dark:border-slate-800/50 mt-2">
                            {/* Detailed Stats */}
                            <div className="grid grid-cols-3 gap-2 pt-3">
                                <div className="p-2 bg-gray-50 dark:bg-slate-800 rounded-lg text-center">
                                    <p className="text-[10px] text-gray-400 uppercase">Presupuesto</p>
                                    <p className="font-bold text-gray-700 dark:text-white text-sm">
                                        <PrivacyMask>{formatExplicit(amount, budgetCurrency)}</PrivacyMask>
                                    </p>
                                </div>
                                <div className="p-2 bg-gray-50 dark:bg-slate-800 rounded-lg text-center">
                                    <p className="text-[10px] text-gray-400 uppercase">Gastado</p>
                                    <p className={`font-bold text-sm ${isOverLimit ? 'text-red-500' : 'text-gray-700 dark:text-white'}`}>
                                        <PrivacyMask>{formatExplicit(spent, budgetCurrency)}</PrivacyMask>
                                    </p>
                                </div>
                                <div className="p-2 bg-gray-50 dark:bg-slate-800 rounded-lg text-center">
                                    <p className="text-[10px] text-gray-400 uppercase">Estado</p>
                                    <p className={`font-bold text-sm flex items-center justify-center gap-1 ${isOverLimit ? 'text-red-500' : isWarning ? 'text-amber-500' : 'text-emerald-500'
                                        }`}>
                                        {isOverLimit ? <Flame size={12} /> : <CheckCircle size={12} />}
                                        {isOverLimit ? 'Excedido' : isWarning ? 'Riesgo' : 'Bien'}
                                    </p>
                                </div>
                            </div>

                            {/* Main Progress Bar */}
                            <div className="space-y-1">
                                <div className="flex justify-between text-xs text-gray-500">
                                    <span>Progreso mensual</span>
                                    <span>{percentage.toFixed(1)}%</span>
                                </div>
                                <div className="h-3 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full ${isOverLimit ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                                            } transition-all duration-500`}
                                        style={{ width: `${Math.min(percentage, 100)}%` }}
                                    />
                                </div>
                            </div>

                            <button
                                onClick={(e) => {
                                    e.stopPropagation()
                                    onClick()
                                }}
                                className={cn(
                                    "w-full py-2.5 mt-2 text-sm font-bold rounded-xl transition-all active:scale-95 text-center",
                                    isJointWorld 
                                        ? "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 dark:text-indigo-400 hover:bg-indigo-100"
                                        : "text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400 hover:bg-purple-100"
                                )}
                            >
                                {isMine || budget.world === 'joint' ? 'Gestionar Presupuesto' : 'Ver Detalles del Presupuesto'}
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </Card>
    )
}
