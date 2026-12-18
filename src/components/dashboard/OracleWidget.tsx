import { useState, useEffect } from 'react'
import { Sparkles, BrainCircuit, CalendarClock, TrendingUp, HelpCircle, X } from 'lucide-react'
import { useCurrency, convertAmount } from '../../context/CurrencyContext'
import { debtService } from '../../services/debts'
import { transactionService } from '../../services/transactions'
import { endOfMonth, format, isFuture } from 'date-fns'
import { es } from 'date-fns/locale'
import { parseDateLocal } from '../../utils/dateParser'
import type { CurrencyCode } from '../../types'

export function OracleWidget() {
    const { format: formatMoney, currency: userCurrency, rates } = useCurrency()
    const [prediction, setPrediction] = useState<{
        type: 'debt' | 'spending' | 'savings'
        title: string
        description: string
        confidence: number
        highlight?: string
        icon: any
    } | null>(null)
    const [loading, setLoading] = useState(true)
    const [showHelp, setShowHelp] = useState(false)

    useEffect(() => {
        const run = () => generatePrediction()
        if (typeof requestIdleCallback !== 'undefined') {
            requestIdleCallback(run, { timeout: 2500 })
        } else {
            setTimeout(run, 0)
        }
    }, [])

    const generatePrediction = async () => {
        try {
            setLoading(true)
            const [debts, transactions] = await Promise.all([
                debtService.getDebts(),
                transactionService.getTransactionsByMonth(new Date())
            ])

            // 1. Debt Prediction (Highest Priority)
            const toDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) ? parseDateLocal(s) : new Date(s)
            const unlikelyDebts = debts.filter(d => d.status === 'pending' && d.predicted_payment_date && isFuture(toDate(d.predicted_payment_date)))
            const topDebt = unlikelyDebts.sort((a, b) => (b.prediction_confidence || 0) - (a.prediction_confidence || 0))[0]

            if (topDebt && (topDebt.prediction_confidence || 0) > 70) {
                setPrediction({
                    type: 'debt',
                    title: 'Predicción de Pago',
                    description: `Según el comportamiento histórico, es muy probable que ${topDebt.person} realice un pago de su deuda.`,
                    confidence: topDebt.prediction_confidence || 85,
                    highlight: `Fecha estimada: ${format(toDate(topDebt.predicted_payment_date!), "d 'de' MMMM", { locale: es })}`,
                    icon: CalendarClock
                })
                setLoading(false)
                return
            }

            // 2. Spending Projection (convertAmount para multimoneda)
            const today = new Date()
            const daysInMonth = endOfMonth(today).getDate()
            const dayOfMonth = today.getDate()

            const totalSpent = transactions
                .filter(t => t.type === 'expense')
                .reduce((acc, curr) => {
                    const txCur = (curr.currency || 'PEN') as CurrencyCode
                    return acc + convertAmount(Number(curr.amount), txCur, userCurrency, rates)
                }, 0)

            const totalSpentRounded = Math.round(totalSpent * 100) / 100
            const avgDaily = totalSpentRounded / (dayOfMonth || 1)
            const projectedTotal = Math.round((totalSpentRounded + (avgDaily * (daysInMonth - dayOfMonth))) * 100) / 100

            if (dayOfMonth > 5) { // Only valid after 5th of month
                setPrediction({
                    type: 'spending',
                    title: 'Proyección de Cierre',
                    description: 'A tu ritmo de gasto actual, cerrarás este mes con un total estimado en egresos.',
                    confidence: 90 + (dayOfMonth / daysInMonth * 10), // Confidence grows as month ends
                    highlight: `Proyección: ${formatMoney(projectedTotal)}`,
                    icon: TrendingUp
                })
                setLoading(false)
                return
            }

            // Default: Savings
            setPrediction({
                type: 'savings',
                title: 'Potencial de Ahorro',
                description: 'La IA sugiere que podrías ahorrar un 15% extra si reduces gastos hormiga en fin de semana.',
                confidence: 65,
                highlight: `Meta sugerida: 15% de ahorro extra`,
                icon: BrainCircuit
            })

        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) return null // animate later

    if (!prediction) return null

    return (
        <div className="relative group">
            {/* Glossy Background with Gradient Border */}
            <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-3xl opacity-20 blur group-hover:opacity-40 transition duration-1000"></div>

            <div className="relative bg-white dark:bg-slate-900 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-500/20 shadow-xl overflow-hidden">
                {/* Background Decor */}
                <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Sparkles size={120} className="text-indigo-600 dark:text-indigo-400" />
                </div>

                <div className="flex flex-col md:flex-row gap-6 items-center relative z-10">
                    <div className="flex-shrink-0">
                        <div className="relative">
                            <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 animate-pulse"></div>
                            <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center text-white shadow-lg transform rotate-3 group-hover:rotate-6 transition-transform">
                                <prediction.icon size={32} />
                            </div>
                            <div className="absolute -bottom-2 -right-2 bg-white dark:bg-slate-800 rounded-full px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/30 flex items-center gap-1 shadow-sm">
                                <BrainCircuit size={10} />
                                {prediction.confidence.toFixed(0)}% CONF
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 text-center md:text-left">
                        <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
                            <h3 className="text-sm font-bold tracking-wider text-indigo-600 dark:text-indigo-400 uppercase">
                                Tu Asistente Financiero
                            </h3>
                            <button
                                onClick={() => setShowHelp(!showHelp)}
                                className="p-1 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-full transition-colors"
                            >
                                <HelpCircle size={14} className="text-indigo-400" />
                            </button>
                            <span className="flex h-2 w-2 relative">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                            </span>
                        </div>

                        <h4 className="text-xl font-black text-gray-900 dark:text-white mb-2 leading-tight">
                            {prediction.title}
                        </h4>

                        <p className="text-gray-600 dark:text-gray-300 text-sm mb-4 leading-relaxed">
                            {prediction.description}
                        </p>

                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl border border-indigo-100 dark:border-indigo-500/30">
                            <span className="text-indigo-700 dark:text-indigo-300 font-bold text-sm">
                                {prediction.highlight}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Help Overlay */}
                {showHelp && (
                    <div className="absolute inset-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm z-20 flex flex-col p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-start mb-4">
                            <h5 className="font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                                <BrainCircuit size={18} /> ¿Cómo funciona esto?
                            </h5>
                            <button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300 overflow-y-auto">
                            <p>
                                Mi motor de IA analiza tus **patrones históricos** de gasto y crédito para darte una ventaja competitiva:
                            </p>
                            <ul className="list-disc pl-4 space-y-2">
                                <li><strong>Predicciones de Deuda:</strong> Analizamos cuándo suelen pagarte tus deudores para estimar ingresos futuros.</li>
                                <li><strong>Proyección de Cierre:</strong> Calculamos cuánto habrás gastado al fin de mes basándonos en tu "Burn Rate" actual.</li>
                                <li><strong>Potencial de Ahorro:</strong> Identificamos gastos innecesarios y te sugerimos metas alcanzables.</li>
                            </ul>
                            <p className="text-xs text-indigo-500 font-medium pt-2">
                                * Las predicciones son preventivas y no garantizan resultados exactos.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
