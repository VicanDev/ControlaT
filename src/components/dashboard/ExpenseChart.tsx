// =====================================================
// ExpenseChart - Distribución de gastos con roundToCent
// Soporta transacciones pre-normalizadas o conversión con convertAmount
// =====================================================

import { useMemo, useState, useEffect } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import { useChartAnimationsDisabled } from '../../hooks/useDevicePerformance'
import type { Transaction } from '../../types'
import type { CurrencyCode } from '../../types'
import { useCurrency, convertAmount } from '../../context/CurrencyContext'
import { usePrivacy } from '../../context/PrivacyContext'
import { roundToCent } from '../../utils/math'

interface ExpenseChartProps {
    transactions: Transaction[]
    /** Cuando se pasa, las transacciones ya tienen amount en esta moneda (sin conversión) */
    normalizedToCurrency?: CurrencyCode
    /** Función para formatear montos (usa formatExplicit cuando filtro por divisa) */
    formatAmount?: (amount: number) => string
}

const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899']

export function ExpenseChart({ transactions, normalizedToCurrency, formatAmount }: ExpenseChartProps) {
    const { format, currency: userCurrency, rates } = useCurrency()
    const formatValue = formatAmount ?? ((n: number) => format(n))
    const { isPrivacyEnabled } = usePrivacy()
    const noAnimations = useChartAnimationsDisabled()

    const [deferred, setDeferred] = useState(false)
    useEffect(() => {
        const run = () => setDeferred(true)
        if (typeof requestIdleCallback !== 'undefined') {
            requestIdleCallback(run, { timeout: 400 })
        } else {
            setTimeout(run, 0)
        }
    }, [])

    const data = useMemo(() => {
        const expenses = transactions.filter((t) => t.type === 'expense')

        const categoryMap = expenses.reduce((acc, curr) => {
            const categoryName = curr.category?.name || 'Otros'
            const amount =
                normalizedToCurrency
                    ? Number(curr.amount)
                    : convertAmount(
                          Number(curr.amount),
                          (curr.currency || 'PEN') as CurrencyCode,
                          userCurrency,
                          rates
                      )
            acc[categoryName] = (acc[categoryName] || 0) + amount
            return acc
        }, {} as Record<string, number>)

        Object.keys(categoryMap).forEach((k) => {
            categoryMap[k] = roundToCent(categoryMap[k])
        })

        const sortedData = Object.entries(categoryMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)

        if (sortedData.length > 5) {
            const top5 = sortedData.slice(0, 5)
            const others = roundToCent(
                sortedData.slice(5).reduce((acc, curr) => acc + curr.value, 0)
            )
            return [...top5, { name: 'Otros', value: others }]
        }

        return sortedData
    }, [transactions, userCurrency, rates, normalizedToCurrency])

    if (data.length === 0) {
        return (
            <div className="h-[300px] flex items-center justify-center text-gray-400 bg-gray-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-gray-200 dark:border-slate-800">
                No hay gastos registrados
            </div>
        )
    }

    if (!deferred) {
        return (
            <div className="h-[300px] animate-pulse bg-gray-100 dark:bg-slate-800/60 rounded-2xl border border-gray-200 dark:border-slate-700" />
        )
    }

    return (
        <div className={`w-full h-[300px] ${isPrivacyEnabled ? 'blur-md select-none' : ''}`}>
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={data}
                        cx="50%"
                        cy="45%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        isAnimationActive={!noAnimations}
                    >
                        {data.map((_, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={COLORS[index % COLORS.length]}
                                strokeWidth={0}
                            />
                        ))}
                    </Pie>
                    <Tooltip
                        formatter={(value: any) => (
                            <span translate="no" className="notranslate">
                                {formatValue(value)}
                            </span>
                        )}
                        contentStyle={{
                            backgroundColor: 'rgba(255, 255, 255, 0.9)',
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                            color: '#1f2937',
                        }}
                    />
                    <Legend
                        layout="horizontal"
                        verticalAlign="bottom"
                        align="center"
                        wrapperStyle={{ paddingTop: '20px', fontSize: '12px' }}
                        formatter={(value) => (
                            <span className="text-gray-600 dark:text-gray-300 font-medium ml-1">
                                {value}
                            </span>
                        )}
                    />
                </PieChart>
            </ResponsiveContainer>
        </div>
    )
}
