import { useMemo, useState, useEffect } from 'react'
import { Lightbulb, CalendarDays, AlertCircle } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Transaction } from '../../types'
import type { CurrencyCode } from '../../types'
import { useCurrency, convertAmount } from '../../context/CurrencyContext'

import { PrivacyMask } from '../ui/PrivacyMask'
import { BudgetAdvisor } from '../budgets/BudgetAdvisor'
import { useProfile } from '../../context/ProfileContext'
import { PremiumGate } from '../ui/PremiumGate'

interface SmartInsightsProps {
    transactions: Transaction[]
}

export function SmartInsights({ transactions }: SmartInsightsProps) {
    const { format: formatMoney, currency, rates } = useCurrency()
    const { isPremium } = useProfile()

    // Helper to determine what counts as "High Value" based on currency
    const getHighValueThreshold = (code: string) => {
        const thresholds: Record<string, number> = {
            'PEN': 500,
            'USD': 150,
            'EUR': 150,
            'MXN': 3000,
            'COP': 600000,
            'CLP': 150000,
            'ARS': 150000,
            'UYU': 6000,
            'PYG': 1000000,
            'BOB': 1000,
            'DOP': 9000
        }
        return thresholds[code] || 500 // fallback
    }

    const insights = useMemo(() => {
        if (transactions.length < 5) return []

        const result = []

        // 1. Analyze Spending by Day of Week
        const expenses = transactions.filter(t => t.type === 'expense')
        const dayTotals = expenses.reduce((acc, curr) => {
            const [y, m, d] = curr.date.split('-').map(Number)
            const localDate = new Date(y, m - 1, d)
            const day = localDate.getDay()
            const txCur = (curr.currency || 'PEN') as CurrencyCode
            const amount = convertAmount(Number(curr.amount), txCur, currency, rates)
            acc[day] = Math.round(((acc[day] || 0) + amount) * 100) / 100
            return acc
        }, {} as Record<number, number>)

        const topDayIndex = Object.keys(dayTotals).reduce((a, b) => dayTotals[Number(a)] > dayTotals[Number(b)] ? a : b, '0')
        // For display name, we need a date that falls on that day index
        const today = new Date()
        const currentDayIndex = today.getDay()
        const diff = Number(topDayIndex) - currentDayIndex
        const targetDate = new Date()
        targetDate.setDate(today.getDate() + diff)
        const topDayName = format(targetDate, 'EEEE', { locale: es })

        if (dayTotals[Number(topDayIndex)] > 0) {
            result.push({
                icon: CalendarDays,
                color: 'text-blue-500',
                bg: 'bg-blue-100 dark:bg-blue-900/30',
                title: 'Patrón Semanal',
                desc: (
                    <span>
                        Tu día de mayor gasto es el <strong className="capitalize">{topDayName}</strong>.
                        Has gastado <PrivacyMask className="font-bold text-blue-600 dark:text-blue-400">{formatMoney(dayTotals[Number(topDayIndex)])}</PrivacyMask> ese día históricamente.
                    </span>
                )
            })
        }

        // 2. High Value Transactions (convertAmount para multimoneda)
        const threshold = getHighValueThreshold(currency)
        const highValueTx = expenses.find(t => {
            const txCur = (t.currency || 'PEN') as CurrencyCode
            const convertedAmount = convertAmount(Number(t.amount), txCur, currency, rates)
            return convertedAmount > threshold
        })

        if (highValueTx) {
            const txCur = (highValueTx.currency || 'PEN') as CurrencyCode
            const convertedAmount = convertAmount(Number(highValueTx.amount), txCur, currency, rates)
            result.push({
                icon: AlertCircle,
                color: 'text-amber-500',
                bg: 'bg-amber-100 dark:bg-amber-900/30',
                title: 'Gasto Inusual',
                desc: (
                    <span>
                        Detectamos un gasto alto de <PrivacyMask className="font-bold text-amber-600 dark:text-amber-400">{formatMoney(convertedAmount)}</PrivacyMask> en "{highValueTx.description}".
                    </span>
                )
            })
        }

        return result
    }, [transactions, formatMoney, currency, rates])

    const [deferred, setDeferred] = useState(false)
    useEffect(() => {
        const run = () => setDeferred(true)
        if (typeof requestIdleCallback !== 'undefined') {
            requestIdleCallback(run, { timeout: 800 })
        } else {
            setTimeout(run, 0)
        }
    }, [])

    if (!deferred) {
        return (
            <div className="min-h-[150px] animate-pulse bg-gray-100 dark:bg-slate-800/60 rounded-3xl border border-gray-200 dark:border-slate-700" />
        )
    }

    if (insights.length === 0) {
        return (
            <div className="bg-white/40 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-3xl border border-white/20 dark:border-slate-700/50 shadow-sm flex items-center justify-center min-h-[150px]">
                <div className="text-center text-gray-500">
                    <Lightbulb className="mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Registra más transacciones para ver el análisis inteligente.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="bg-white/40 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-3xl border border-white/20 dark:border-slate-700/50 shadow-sm">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Lightbulb className="text-blue-500" />
                Patrones de Gasto
            </h3>

            <div className="space-y-4">
                <div className="space-y-4">
                    {isPremium ? (
                        <>
                            <BudgetAdvisor />

                            {insights.map((insight, idx) => {
                                const Icon = insight.icon

                                return (
                                    <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-white/50 dark:bg-slate-700/30 border border-white/10 dark:border-slate-600/50">
                                        <div className={`p-3 rounded-xl h-fit ${insight.bg}`}>
                                            <Icon size={20} className={insight.color} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-sm text-gray-900 dark:text-white mb-1">
                                                {insight.title}
                                            </h4>
                                            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                                {insight.desc}
                                            </p>
                                        </div>
                                    </div>
                                )
                            })}
                        </>
                    ) : (
                        <PremiumGate blur={true} feature="ai_insights">
                            <div className="flex gap-4 p-4 rounded-2xl bg-white/50 dark:bg-slate-700/30 border border-white/10 dark:border-slate-600/50">
                                <div className="p-3 rounded-xl h-fit bg-blue-100 dark:bg-blue-900/30">
                                    <CalendarDays size={20} className="text-blue-500" />
                                </div>
                                <div className="flex-1">
                                    <div className="h-4 w-32 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
                                    <div className="h-3 w-4/5 bg-gray-200 dark:bg-gray-700 rounded"></div>
                                </div>
                            </div>
                            <div className="flex gap-4 p-4 rounded-2xl bg-white/50 dark:bg-slate-700/30 border border-white/10 dark:border-slate-600/50">
                                <div className="p-3 rounded-xl h-fit bg-amber-100 dark:bg-amber-900/30">
                                    <AlertCircle size={20} className="text-amber-500" />
                                </div>
                                <div className="flex-1">
                                    <div className="h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
                                    <div className="h-3 w-3/4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                                </div>
                            </div>
                        </PremiumGate>
                    )}

                    {!isPremium && insights.length > 1 && (
                        <PremiumGate blur={false}>
                            <div className="p-4 bg-gray-50 border-gray-100 rounded-2xl opacity-0">Fake Insight Placeholder</div>
                        </PremiumGate>
                    )}
                </div>
            </div>
        </div>
    )
}
