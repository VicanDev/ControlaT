// =====================================================
// AI Insight Card Component
// Muestra insights generados por IA con indicador de tier
// =====================================================

import { Card } from '../ui/Card'
import { useAIInsight, useRefreshInsight } from '../../hooks/useAIInsight'
import { useProfile } from '../../context/ProfileContext'
import { usePlatform } from '../../context/PlatformContext'
import { RefreshCw, Sparkles, Crown } from 'lucide-react'
import { useState } from 'react'

export function AIInsightCard() {
    const { profile, isPremium } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const { data: insight, isLoading } = useAIInsight(profile?.id)
    const refreshInsight = useRefreshInsight()
    const [isRefreshing, setIsRefreshing] = useState(false)

    const handleRefresh = async () => {
        if (!profile?.id) return
        setIsRefreshing(true)
        try {
            await refreshInsight.mutateAsync(profile.id)
        } finally {
            setTimeout(() => setIsRefreshing(false), 1000)
        }
    }

    // Feature solo para premium
    if (!isPremium) {
        if (hidePremiumLockUi) return null

        return (
            <Card className="p-6 bg-gradient-to-br from-purple-50 to to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 border-purple-200 dark:border-purple-800">
                <div className="flex items-start gap-4">
                    <Crown className="text-yellow-500 flex-shrink-0" size={32} />
                    <div className="flex-1">
                        <h3 className="font-bold text-purple-900 dark:text-purple-100 mb-2">
                            ✨ Análisis Inteligente (IA) - Premium
                        </h3>
                        <p className="text-sm text-purple-700 dark:text-purple-300 mb-3">
                            Obtén un análisis avanzado de tus finanzas con IA.
                        </p>
                        <button
                            onClick={() => window.location.href = '/premium'}
                            className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-medium hover:from-purple-700 hover:to-blue-700"
                        >
                            Actualizar a Premium
                        </button>
                    </div>
                </div>
            </Card>
        )
    }

    if (isLoading) {
        return (
            <Card className="p-6">
                <div className="animate-pulse space-y-3">
                    <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-1/4"></div>
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-5/6"></div>
                </div>
            </Card>
        )
    }

    if (!insight) {
        return (
            <Card className="p-6 bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900/20 dark:to-zinc-800/20 border-zinc-200 dark:border-zinc-700">
                <div className="text-center py-4">
                    <div className="text-4xl mb-3">📊</div>
                    <h3 className="font-bold text-zinc-900 dark:text-white mb-2">
                        No hay suficientes datos aún
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        Agrega tus primeras transacciones para recibir un análisis personalizado sobre tus gastos.
                    </p>
                </div>
            </Card>
        )
    }

    const tierConfig = {
        gemini: {
            badge: '✨ IA Avanzada',
            color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400',
            gradient: 'from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20',
            border: 'border-purple-200 dark:border-purple-800'
        },
        'local-ml': {
            badge: '🔧 Análisis Local',
            color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400',
            gradient: 'from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20',
            border: 'border-blue-200 dark:border-blue-800'
        },
        basic: {
            badge: '📊 Estadísticas',
            color: 'text-zinc-600 bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-400',
            gradient: 'from-zinc-50 to-zinc-100 dark:from-zinc-900/20 dark:to-zinc-800/20',
            border: 'border-zinc-200 dark:border-zinc-700'
        }
    }

    const config = tierConfig[insight.source] || tierConfig.basic

    // Helper to render bold text and format list items based on emojis
    const renderStyledText = (text: string) => {
        // Force newlines before common list emojis if they are not at the start
        const formattedText = text
            .replace(/([^\n])\s(👉|💡|⚠️|💎|📊|📈|📉)/g, '$1\n\n$2') // Add double line break before these emojis
            .replace(/\. \s/g, '.\n') // Add line break after periods for readability

        return formattedText.split('**').map((part, index) => {
            if (index % 2 === 1) {
                return <strong key={index} className="font-bold text-gray-900 dark:text-white">{part}</strong>
            }
            return part
        })
    }

    return (
        <Card className={`p-6 bg-gradient-to-br ${config.gradient} ${config.border} shadow-sm`}>
            <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-full ${config.color} bg-opacity-20`}>
                        <Sparkles size={18} />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900 dark:text-white text-base">
                            Análisis Financiero
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            Análisis inteligente de tus movimientos
                        </p>
                    </div>
                </div>

                <button
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="p-2 rounded-lg hover:bg-white/50 dark:hover:bg-black/20 transition-colors disabled:opacity-50"
                    title="Actualizar análisis"
                >
                    <RefreshCw
                        size={16}
                        className={`text-gray-400 dark:text-gray-500 ${isRefreshing ? 'animate-spin' : ''}`}
                    />
                </button>
            </div>

            <div className="pl-1">
                <p className="text-sm md:text-base text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
                    {renderStyledText(insight.insight)}
                </p>
            </div>
        </Card>
    )
}
