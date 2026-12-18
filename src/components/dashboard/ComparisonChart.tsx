import { useMemo, useState, useEffect } from 'react'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { useChartAnimationsDisabled } from '../../hooks/useDevicePerformance'
import { Card } from '../ui/Card'
import { useCurrency, convertAmount } from '../../context/CurrencyContext'
import { usePrivacy } from '../../context/PrivacyContext'
import type { Transaction } from '../../types'
import type { CurrencyCode } from '../../types'
import { isSameMonth, subMonths, getDate } from 'date-fns'
import { cn } from '../../lib/utils'
import { parseDateLocal } from '../../utils/dateParser'

interface ComparisonChartProps {
    transactions: Transaction[]
}

export function ComparisonChart({ transactions }: ComparisonChartProps) {
    const { format: formatMoney, currency: userCurrency, rates } = useCurrency()
    const { isPrivacyEnabled } = usePrivacy()
    const noAnimations = useChartAnimationsDisabled()

    const today = new Date()
    const lastMonth = subMonths(today, 1)

    const { dataMap } = useMemo(() => {
        const map = new Map<number, { day: number; current: number; previous: number }>()
        for (let i = 1; i <= 31; i++) {
            map.set(i, { day: i, current: 0, previous: 0 })
        }

        transactions.forEach(t => {
            if (t.type !== 'expense') return
            const date = parseDateLocal(t.date)
            const day = getDate(date)
            const txCur = (t.currency || 'PEN') as CurrencyCode
            const amount = convertAmount(Number(t.amount), txCur, userCurrency, rates)

            if (isSameMonth(date, today)) {
                const entry = map.get(day)!
                entry.current += amount
            } else if (isSameMonth(date, lastMonth)) {
                const entry = map.get(day)!
                entry.previous += amount
            }
        })

        return { dataMap: map }
    }, [transactions, userCurrency, rates])

    // Accumulate for cumulative view? Or daily?
    // Let's do cumulative to see the trend lines crossing
    const data = Array.from(dataMap.values())
    let accCurrent = 0
    let accPrevious = 0

    const cumulativeData = data.map(item => {
        accCurrent += item.current
        accPrevious += item.previous
        return {
            day: item.day,
            current: accCurrent,
            previous: accPrevious
        }
    })

    const currentDay = getDate(today)
    const finalData = cumulativeData.map(d => ({
        ...d,
        current: d.day > currentDay ? null : d.current
    }))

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
            <Card className="h-[400px] animate-pulse bg-gray-100 dark:bg-slate-800/60" />
        )
    }

    return (
        <Card className={cn("p-6 transition-all duration-300", isPrivacyEnabled && "blur-sm")}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h3 className="font-bold text-gray-900 dark:text-white">Comparativa Mensual</h3>
                    <p className="text-sm text-gray-500">Gasto acumulado vs mes anterior</p>
                </div>
                <div className="flex gap-4 text-xs">
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                        <span className="text-gray-600 dark:text-gray-300">Este Mes</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-3 rounded-full bg-gray-300 dark:bg-gray-600"></div>
                        <span className="text-gray-600 dark:text-gray-300">Mes Pasado</span>
                    </div>
                </div>
            </div>

            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={finalData}>
                        <defs>
                            <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1} />
                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis
                            dataKey="day"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#9CA3AF', fontSize: 12 }}
                            interval={4}
                        />
                        <YAxis
                            hide
                            domain={[0, 'auto']}
                        />
                        <Tooltip
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            formatter={(value: any) => formatMoney(value)}
                        />
                        <Area
                            type="monotone"
                            dataKey="previous"
                            stroke="#9CA3AF"
                            strokeWidth={2}
                            strokeDasharray="5 5"
                            fill="transparent"
                            name="Mes Pasado"
                            isAnimationActive={!noAnimations}
                        />
                        <Area
                            type="monotone"
                            dataKey="current"
                            stroke="#3b82f6"
                            strokeWidth={3}
                            fill="url(#colorCurrent)"
                            name="Este Mes"
                            isAnimationActive={!noAnimations}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </Card>
    )
}
