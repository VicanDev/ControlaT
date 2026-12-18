// =====================================================
// TrendChart - Evolución financiera con roundToCent
// Recibe transacciones con amount ya en moneda de visualización
// =====================================================

import { useMemo } from 'react'
import {
    ComposedChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from 'recharts'
import { useChartAnimationsDisabled } from '../../hooks/useDevicePerformance'
import { format, eachDayOfInterval, isSameDay, eachMonthOfInterval } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Transaction } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { usePrivacy } from '../../context/PrivacyContext'
import { parseDateLocal } from '../../utils/dateParser'
import { roundToCent } from '../../utils/math'

interface TrendChartProps {
    transactions: Transaction[]
    dateRange: { start: Date; end: Date }
    view: 'daily' | 'monthly'
    formatAmount?: (amount: number) => string
}

export function TrendChart({ transactions, dateRange, view, formatAmount }: TrendChartProps) {
    const { format: formatMoney, symbol } = useCurrency()
    const formatValue = formatAmount ?? formatMoney
    const { isPrivacyEnabled } = usePrivacy()
    const noAnimations = useChartAnimationsDisabled()

    const data = useMemo(() => {
        let interval: Date[]

        if (view === 'daily') {
            interval = eachDayOfInterval({ start: dateRange.start, end: dateRange.end })
        } else {
            interval = eachMonthOfInterval({ start: dateRange.start, end: dateRange.end })
        }

        return interval.map((date) => {
            const label =
                view === 'daily'
                    ? format(date, 'd MMM', { locale: es })
                    : format(date, 'MMM yyyy', { locale: es })

            const periodTxs = transactions.filter((t) => {
                const tDate = parseDateLocal(t.date)
                if (view === 'daily') return isSameDay(tDate, date)
                return tDate.getMonth() === date.getMonth() && tDate.getFullYear() === date.getFullYear()
            })

            const income = roundToCent(
                periodTxs
                    .filter((t) => t.type === 'income')
                    .reduce((acc, curr) => acc + Number(curr.amount), 0)
            )
            const expense = roundToCent(
                periodTxs
                    .filter((t) => t.type === 'expense')
                    .reduce((acc, curr) => acc + Number(curr.amount), 0)
            )
            const balance = roundToCent(income - expense)

            return {
                date: label,
                ingresos: income,
                gastos: expense,
                balance,
            }
        })
    }, [transactions, dateRange, view])

    if (transactions.length === 0) {
        return (
            <div className="h-[300px] flex items-center justify-center text-gray-400 bg-gray-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-gray-200 dark:border-slate-800">
                Sin datos para mostrar en este periodo
            </div>
        )
    }

    return (
        <div className={`w-full h-[350px] ${isPrivacyEnabled ? 'blur-md select-none' : ''}`}>
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.5} />
                    <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#6B7280', fontSize: 11 }}
                        tickMargin={10}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#6B7280', fontSize: 11 }}
                        tickFormatter={(value) => `${symbol}${value / 1000}k`}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: 'rgba(255, 255, 255, 0.95)',
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                            fontSize: '12px',
                        }}
                        formatter={(value: any) => (
                            <span className="font-bold text-gray-900">{formatValue(value)}</span>
                        )}
                        labelStyle={{ color: '#6B7280', marginBottom: '8px' }}
                    />
                    <Legend
                        verticalAlign="top"
                        height={36}
                        iconType="circle"
                        formatter={(value) => (
                            <span className="text-xs font-bold text-gray-500 capitalize">{value}</span>
                        )}
                    />

                    <Bar
                        dataKey="ingresos"
                        name="Ingresos"
                        fill="#10B981"
                        radius={[4, 4, 0, 0]}
                        barSize={20}
                        opacity={0.3}
                        isAnimationActive={!noAnimations}
                    />
                    <Bar
                        dataKey="gastos"
                        name="Gastos"
                        fill="#EF4444"
                        radius={[4, 4, 0, 0]}
                        barSize={20}
                        opacity={0.8}
                        isAnimationActive={!noAnimations}
                    />
                    <Line
                        type="monotone"
                        dataKey="balance"
                        name="Balance Neto"
                        stroke="#3B82F6"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#3B82F6', strokeWidth: 2, stroke: '#fff' }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={!noAnimations}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    )
}
