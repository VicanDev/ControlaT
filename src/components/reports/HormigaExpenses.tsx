// =====================================================
// HormigaExpenses - Análisis de pequeños gastos repetitivos
// Recibe transacciones con amount ya en moneda de visualización
// =====================================================

import { useMemo } from 'react'
import { AlertCircle, TrendingDown, Info } from 'lucide-react'
import type { Transaction } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { roundToCent } from '../../utils/math'

interface HormigaExpensesProps {
    transactions: Transaction[]
    formatAmount?: (amount: number) => string
}

export function HormigaExpenses({ transactions, formatAmount }: HormigaExpensesProps) {
    const { format: formatMoney } = useCurrency()
    const formatValue = formatAmount ?? formatMoney

    const recurringExpenses = useMemo(() => {
        const expenses = transactions.filter((t) => t.type === 'expense')
        const groups: Record<string, Transaction[]> = {}

        expenses.forEach((t) => {
            const key = `${t.description.toLowerCase().trim()}-${Math.round(Number(t.amount))}`
            if (!groups[key]) groups[key] = []
            groups[key].push(t)
        })

        return Object.values(groups)
            .filter((group) => group.length >= 2)
            .map((group) => {
                const sample = group[0]
                const totalImpact = roundToCent(
                    group.reduce((acc, curr) => acc + Number(curr.amount), 0)
                )
                return {
                    description: sample.description,
                    amount: roundToCent(Number(sample.amount)),
                    count: group.length,
                    totalImpact,
                    category: sample.category?.name,
                }
            })
            .sort((a, b) => b.totalImpact - a.totalImpact)
            .slice(0, 5)
    }, [transactions])

    if (transactions.length === 0) return null

    if (recurringExpenses.length === 0) {
        return (
            <div className="rounded-2xl border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                        <Info size={20} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-900 dark:text-white">
                            Sin gastos hormiga detectados 🐜🛡️
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            No tienes consumos pequeños repetidos en este periodo. ¡Tus compras están bajo control!
                        </p>
                    </div>
                </div>
            </div>
        )
    }

    const total = roundToCent(recurringExpenses.reduce((acc, curr) => acc + curr.totalImpact, 0))

    return (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/10 dark:to-orange-900/10 rounded-3xl p-6 border border-amber-100 dark:border-amber-500/20">
            <h3 className="text-lg font-bold text-amber-700 dark:text-amber-400 mb-4 flex items-center gap-2">
                <AlertCircle size={18} />
                Gastos Hormiga Detectados 🐜
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Hemos detectado estos gastos repetitivos que suman un total de{' '}
                <span className="font-bold text-gray-900 dark:text-gray-200">{formatValue(total)}</span>{' '}
                en este periodo.
            </p>

            <div className="space-y-3">
                {recurringExpenses.map((group, idx) => (
                    <div
                        key={idx}
                        className="bg-white/60 dark:bg-slate-900/40 p-3 rounded-xl flex items-center justify-between backdrop-blur-sm border border-amber-100/50 dark:border-amber-900/20"
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                <TrendingDown size={14} />
                            </div>
                            <div>
                                <p className="font-bold text-gray-900 dark:text-white text-sm">
                                    {group.description}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {group.count} veces x {formatMoney(group.amount)}
                                </p>
                            </div>
                        </div>
                        <div className="text-right">
                            <span className="block font-black text-amber-600 dark:text-amber-400 text-sm">
                                {formatValue(group.totalImpact)}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
            <p className="mt-4 text-[10px] text-amber-600/60 dark:text-amber-400/40 font-bold uppercase tracking-widest text-center">
                Vigilad estos pequeños gastos juntos
            </p>
        </div>
    )
}
