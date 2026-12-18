import { useMemo, useState, useEffect } from 'react'
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from 'recharts'
import { useChartAnimationsDisabled } from '../../hooks/useDevicePerformance'
import { format, addDays, getDate } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Subscription, Transaction } from '../../types'
import { parseDateLocal } from '../../utils/dateParser'
import { useCurrency, convertAmount, type CurrencyCode } from '../../context/CurrencyContext'
import { HelpCircle, X, LineChart, Info } from 'lucide-react'

interface ProjectionChartProps {
    currentBalance: number
    subscriptions: Subscription[]
    history: Transaction[] // Last 30-60 days to calc avg
}

export function ProjectionChart({ currentBalance, subscriptions, history }: ProjectionChartProps) {
    const { currency, rates, symbol } = useCurrency()
    const [showHelp, setShowHelp] = useState(false)
    const noAnimations = useChartAnimationsDisabled()

    const [deferred, setDeferred] = useState(false)
    useEffect(() => {
        const run = () => setDeferred(true)
        if (typeof requestIdleCallback !== 'undefined') {
            requestIdleCallback(run, { timeout: 600 })
        } else {
            setTimeout(run, 0)
        }
    }, [])
    const projectionData = useMemo(() => {
        // 1. Calculate Average Daily Variable Spend (excluding subscriptions)
        // We assume 'history' contains recent expenses.
        // Needs to filter out potential large one-offs? For now simple average.
        const expenses = history.filter(t => t.type === 'expense')
        const totalSpent = expenses.reduce((sum, t) => {
            const txCurrency = (t.currency || currency) as CurrencyCode
            return sum + convertAmount(Number(t.amount), txCurrency, currency, rates)
        }, 0)

        // Avoid division by zero & Calculate Dynamic Burn Rate based on available history
        // If we only have 5 days of data (e.g., start of month), we divide by 5, not 30.
        let daysInHistory = 1
        if (history.length > 0) {
            const dates = history.map(t => parseDateLocal(t.date))
            const earliest = new Date(Math.min(...dates.map(d => d.getTime())))
            const today = new Date()
            const diff = Math.ceil((today.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24))
            daysInHistory = Math.max(diff, 1) // At least 1 day
        }

        // Fallback: If history is empty but we want to assume standard month? 
        // No, if empty history, burn is 0. Correct.

        const dailyAvgBurn = totalSpent / daysInHistory

        // 2. Generate Projection
        const data = []
        let balance = currentBalance

        for (let i = 0; i <= 30; i++) {
            const date = addDays(new Date(), i)
            const dayOfMonth = getDate(date)

            // Subtract Daily Avg
            if (i > 0) { // Don't subtract on day 0
                balance -= dailyAvgBurn
            }

            // Subtract Subscriptions due this day
            // Note: Subscription billing_day is just a number (1-31)
            const todaySubs = subscriptions.filter(s => s.active && s.billing_day === dayOfMonth)
            const subCost = todaySubs.reduce((sum, s) => {
                // SUBSCRIPTION NORMALIZATION FIX:
                // Convert subscription amount (s.currency) to Main Currency (currency)
                // rates relative to PEN. Factor = rates[source] / rates[target]
                const sourceRate = rates[(s.currency as CurrencyCode) || 'PEN'] || 1
                const targetRate = rates[currency] || 1
                const exchangeRate = sourceRate / targetRate

                return sum + (Number(s.amount) * exchangeRate)
            }, 0)
            balance -= subCost

            data.push({
                date: format(date, 'd MMM', { locale: es }),
                balance: Math.round(balance),
                subs: subCost > 0 ? subCost : null // For tooltip
            })
        }
        return { data, dailyAvgBurn }
    }, [currentBalance, subscriptions, history])

    const { data, dailyAvgBurn } = projectionData

    const isPositive = data.length > 0 ? data[data.length - 1].balance > 0 : true

    if (!deferred) {
        return (
            <div className="h-[350px] animate-pulse bg-gray-100 dark:bg-slate-800/60 rounded-3xl border border-gray-200 dark:border-slate-700" />
        )
    }

    return (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-gray-100 dark:border-slate-700 shadow-sm">
            <div className="flex justify-between items-end mb-6">
                <div>
                    <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        🔮 Proyección a 30 días
                        <button
                            onClick={() => setShowHelp(!showHelp)}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                        >
                            <HelpCircle size={14} className="text-gray-400" />
                        </button>
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {dailyAvgBurn > 0
                            ? `Basado en ${symbol} ${Math.round(dailyAvgBurn)} de gasto diario y suscripciones.`
                            : `Aún no hay gastos suficientes este mes para proyectar.`
                        }
                    </p>
                </div>
                <div className="text-right">
                    <span className="text-xs text-gray-500 block">Estimado en 30 días</span>
                    <span className={`text-xl font-bold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {symbol} {data.length > 0 ? data[data.length - 1].balance.toLocaleString() : currentBalance.toLocaleString()}
                    </span>
                </div>
            </div>

            <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data}>
                        <defs>
                            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={isPositive ? "#10b981" : "#ef4444"} stopOpacity={0.2} />
                                <stop offset="95%" stopColor={isPositive ? "#10b981" : "#ef4444"} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.3} />
                        <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            interval={6} // Show every ~week
                        />
                        <YAxis
                            hide
                        />
                        <Tooltip
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            formatter={(value: any) => [`${symbol} ${value}`, 'Saldo Estimado']}
                        />
                        <Area
                            type="monotone"
                            dataKey="balance"
                            stroke={isPositive ? "#10b981" : "#ef4444"}
                            strokeWidth={3}
                            fillOpacity={1}
                            fill="url(#colorBalance)"
                            isAnimationActive={!noAnimations}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 flex gap-4 text-xs text-gray-500 justify-center">
                <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 opacity-50"></div>
                    Saldo Recurrente
                </div>
                <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-red-500 opacity-50"></div>
                    Gastos Diarios (Promedio)
                </div>
            </div>

            {/* Help Overlay */}
            {showHelp && (
                <div className="absolute inset-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm z-20 flex flex-col p-6 animate-in fade-in zoom-in duration-200 rounded-3xl">
                    <div className="flex justify-between items-start mb-4">
                        <h5 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <LineChart size={18} className="text-indigo-500" /> Inteligencia Predictiva
                        </h5>
                        <button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="space-y-4 text-sm text-gray-600 dark:text-gray-300 overflow-y-auto">
                        <p>
                            Este gráfico estima cómo se verá tu cuenta en **30 días** analizando dos factores clave:
                        </p>
                        <div className="bg-gray-50 dark:bg-slate-800/50 p-3 rounded-xl border border-gray-100 dark:border-slate-700">
                            <p className="flex items-start gap-2">
                                <Info size={16} className="text-blue-500 mt-0.5 flex-shrink-0" />
                                <span><strong>Burn Rate:</strong> Calculamos tu gasto diario promedio (comida, transporte, etc.) basado en tus movimientos de este mes.</span>
                            </p>
                        </div>
                        <div className="bg-gray-50 dark:bg-slate-800/50 p-3 rounded-xl border border-gray-100 dark:border-slate-700">
                            <p className="flex items-start gap-2">
                                <Info size={16} className="text-purple-500 mt-0.5 flex-shrink-0" />
                                <span><strong>Pagos Fijos:</strong> Incluimos tus próximas suscripciones activas según su fecha de cobro.</span>
                            </p>
                        </div>
                        <p className="text-xs text-gray-500 italic">
                            Úsalo para prever si llegarás a fin de mes con saldo positivo o si necesitas ajustar tus gastos hoy.
                        </p>
                    </div>
                </div>
            )}
        </div>
    )
}
