import { Card } from '../ui/Card'
import { TrendingUp, TrendingDown, AlertCircle, Award, Info } from 'lucide-react'
import { calculateInsights, type Insight } from '../../utils/insightsCalculator'
import type { Transaction } from '@/types'
import { useProfile } from '../../context/ProfileContext'
import { PremiumGate } from '../ui/PremiumGate'
import { useCurrency } from '../../context/CurrencyContext'

interface InsightsCardProps {
    transactions: Transaction[]
}

export function InsightsCard({ transactions }: InsightsCardProps) {
    const { isPremium } = useProfile()
    const { symbol, currency, rates } = useCurrency()
    const insights = calculateInsights(transactions, symbol, currency, rates)

    // Even if empty, we might want to show the premium teaser if user is not premium?
    // But if there are no transactions, we probably shouldn't show anything even for premium?
    // Let's keep the existing check "if (insights.length === 0) return null" but ONLY if premium.
    // If NOT premium, we always want to engage them with the locked feature if appropriate.
    // However, keeping it simple: if no insights calculated (e.g. no data), hide card.
    if (insights.length === 0) {
        return null
    }

    const getIcon = (type: Insight['type']) => {
        switch (type) {
            case 'success':
                return <TrendingDown className="text-emerald-500" size={20} />
            case 'warning':
                return <AlertCircle className="text-amber-500" size={20} />
            case 'achievement':
                return <Award className="text-purple-500" size={20} />
            case 'info':
                return <Info className="text-blue-500" size={20} />
            default:
                return <TrendingUp className="text-zinc-500" size={20} />
        }
    }

    const getBgColor = (type: Insight['type']) => {
        switch (type) {
            case 'success':
                return 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800'
            case 'warning':
                return 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800'
            case 'achievement':
                return 'bg-purple-50 dark:bg-purple-900/10 border-purple-200 dark:border-purple-800'
            case 'info':
                return 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800'
            default:
                return 'bg-zinc-50 dark:bg-zinc-900/10 border-zinc-200 dark:border-zinc-800'
        }
    }

    const getTextColor = (type: Insight['type']) => {
        switch (type) {
            case 'success':
                return 'text-emerald-700 dark:text-emerald-300'
            case 'warning':
                return 'text-amber-700 dark:text-amber-300'
            case 'achievement':
                return 'text-purple-700 dark:text-purple-300'
            case 'info':
                return 'text-blue-700 dark:text-blue-300'
            default:
                return 'text-zinc-700 dark:text-zinc-300'
        }
    }

    return (
        <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <span className="text-2xl">💡</span>
                    Análisis Inteligente
                </h3>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-full">
                    Actualizado hoy
                </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {!isPremium ? (
                    <PremiumGate blur={true} feature="smart_insights">
                        {/* Dummy blurred content to look like real insights */}
                        <div className="border rounded-lg p-4 bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200">
                            <div className="flex items-start gap-3">
                                <div className="mt-1"><TrendingDown className="text-emerald-500" size={20} /></div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-sm text-emerald-700 mb-1">Ahorro detectado</h4>
                                    <p className="text-xs text-zinc-600">Has reducido tus gastos en alimentación este mes.</p>
                                </div>
                            </div>
                        </div>
                        <div className="border rounded-lg p-4 bg-amber-50 dark:bg-amber-900/10 border-amber-200">
                            <div className="flex items-start gap-3">
                                <div className="mt-1"><AlertCircle className="text-amber-500" size={20} /></div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-sm text-amber-700 mb-1">Gasto frecuente</h4>
                                    <p className="text-xs text-zinc-600">Considera reducir tus gastos hormiga.</p>
                                </div>
                            </div>
                        </div>
                    </PremiumGate>
                ) : (
                    insights.map(insight => (
                        <div
                            key={insight.id}
                            className={`border rounded-lg p-4 transition-all hover:shadow-md ${getBgColor(insight.type)}`}
                        >
                            <div className="flex items-start gap-3">
                                <div className="flex-shrink-0 mt-1">
                                    {getIcon(insight.type)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-2 mb-1">
                                        <h4 className={`font-semibold text-sm ${getTextColor(insight.type)}`}>
                                            <span className="mr-1">{insight.emoji}</span>
                                            {insight.title}
                                        </h4>
                                        {insight.metric && (
                                            <span className={`text-xs font-bold whitespace-nowrap ${getTextColor(insight.type)}`}>
                                                {insight.metric}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                                        {insight.description}
                                    </p>

                                    {/* Change indicator */}
                                    {insight.change !== undefined && (
                                        <div className="mt-2 flex items-center gap-1">
                                            {insight.change > 0 ? (
                                                <TrendingUp size={12} className="text-red-500" />
                                            ) : (
                                                <TrendingDown size={12} className="text-emerald-500" />
                                            )}
                                            <span className={`text-xs font-semibold ${insight.change > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
                                                }`}>
                                                {Math.abs(insight.change).toFixed(0)}%
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Helpful tip */}
            <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
                <p className="text-xs text-blue-800 dark:text-blue-200">
                    💡 <span className="font-semibold">Tip:</span> Estos insights se actualizan automáticamente con tus transacciones
                </p>
            </div>
        </Card>
    )
}
