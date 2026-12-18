import { useMemo, useState, useEffect } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useChartAnimationsDisabled } from '../../hooks/useDevicePerformance'
import { format, subDays, startOfDay, isSameDay } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Transaction } from '../../types'
import { parseDateLocal } from '../../utils/dateParser'

interface TrendChartProps {
    transactions: Transaction[]
}

import { useCurrency, convertAmount } from '../../context/CurrencyContext'
import { usePrivacy } from '../../context/PrivacyContext'
import type { CurrencyCode } from '../../types'

export function TrendChart({ transactions }: TrendChartProps) {
    const { format: formatMoney, currency: userCurrency, rates } = useCurrency()
    const { isPrivacyEnabled } = usePrivacy()
    const noAnimations = useChartAnimationsDisabled()
    const data = useMemo(() => {
        const last7Days = Array.from({ length: 7 }, (_, i) => {
            const date = subDays(new Date(), 6 - i)
            return startOfDay(date)
        })

        return last7Days.map(date => {
            const dayTransactions = transactions.filter(t =>
                isSameDay(parseDateLocal(t.date), date)
            )

            const income = dayTransactions
                .filter(t => t.type === 'income')
                .reduce((acc, curr) => {
                    const txCur = (curr.currency || 'PEN') as CurrencyCode
                    return acc + convertAmount(Number(curr.amount), txCur, userCurrency, rates)
                }, 0)

            const expense = dayTransactions
                .filter(t => t.type === 'expense')
                .reduce((acc, curr) => {
                    const txCur = (curr.currency || 'PEN') as CurrencyCode
                    return acc + convertAmount(Number(curr.amount), txCur, userCurrency, rates)
                }, 0)

            return {
                date: format(date, 'EEE', { locale: es }),
                ingresos: Math.round(income * 100) / 100,
                gastos: Math.round(expense * 100) / 100
            }
        })
    }, [transactions, userCurrency, rates])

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
            <div className="h-[348px] animate-pulse bg-gray-100 dark:bg-slate-800/60 rounded-3xl border border-gray-200 dark:border-slate-700" />
        )
    }

    return (
        <div className={`bg-white/40 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-3xl border border-white/20 dark:border-slate-700/50 shadow-sm ${isPrivacyEnabled ? 'blur-md select-none' : ''}`}>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Balance últimos 7 días</h3>
            <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data}>
                        <defs>
                            <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" strokeOpacity={0.3} />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} />
                        <Tooltip
                            formatter={(value: any) => formatMoney(value)}
                            contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        />
                        <Area
                            type="monotone"
                            dataKey="ingresos"
                            stroke="#10B981"
                            fillOpacity={1}
                            fill="url(#colorIncome)"
                            strokeWidth={3}
                            isAnimationActive={!noAnimations}
                        />
                        <Area
                            type="monotone"
                            dataKey="gastos"
                            stroke="#EF4444"
                            fillOpacity={1}
                            fill="url(#colorExpense)"
                            strokeWidth={3}
                            isAnimationActive={!noAnimations}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    )
}
