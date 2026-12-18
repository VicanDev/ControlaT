import { useState, useEffect } from 'react'
import { Card } from '../ui/Card'
import { transactionService } from '../../services/transactions'
import { useCurrency } from '../../context/CurrencyContext'
import { useProfile } from '../../context/ProfileContext'
import { usePlatform } from '../../context/PlatformContext'
import { Lock } from 'lucide-react'

export function MoodInsights() {
    const { format: formatMoney } = useCurrency()
    const { isPremium } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const [insight, setInsight] = useState<string | null>(null)

    useEffect(() => {
        if (!isPremium) return
        analyzeMoods()
    }, [isPremium])

    if (!isPremium) {
        if (hidePremiumLockUi) return null

        return (
            <Card className="p-4 bg-slate-50 dark:bg-slate-900 border-dashed border-2 border-slate-200 dark:border-slate-800 flex items-center justify-center gap-3 opacity-60">
                <Lock size={16} className="text-slate-400" />
                <span className="text-xs text-slate-500 font-medium">Psicología Financiera (Premium)</span>
            </Card>
        )
    }

    const analyzeMoods = async () => {
        try {
            const txs = await transactionService.getTransactions()
            const moodMap = JSON.parse(localStorage.getItem('tx_moods') || '{}')

            // Group spending by mood
            const moodSpending: Record<string, number> = {}
            let totalTracked = 0

            txs.forEach(t => {
                const m = moodMap[t.id]
                if (m && t.type === 'expense') {
                    moodSpending[m] = (moodSpending[m] || 0) + Number(t.amount)
                    totalTracked++
                }
            })

            if (totalTracked < 3) return // Need more data

            // Find mood with highest spending
            let maxMood = ''
            let maxAmount = 0

            Object.entries(moodSpending).forEach(([m, amount]) => {
                if (amount > maxAmount) {
                    maxAmount = amount
                    maxMood = m
                }
            })

            if (maxMood) {
                const moodLabels: Record<string, string> = {
                    happy: 'feliz 😊',
                    excited: 'emocionado 🤩',
                    neutral: 'tranquilo 😐',
                    stressed: 'estresado 😫',
                    sad: 'triste 😢',
                }

                setInsight(`Tus mayores gastos ocurren cuando te sientes **${moodLabels[maxMood] || maxMood}** (Total: ${formatMoney(maxAmount)}).`)
            }

        } catch (error) {
            console.error(error)
        }
    }

    if (!insight) return null

    return (
        <Card className="p-4 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border-indigo-100 dark:border-indigo-900/50">
            <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-100 mb-1 flex items-center gap-2">
                🎭 Psicología Financiera
            </h3>
            <p className="text-sm text-indigo-800 dark:text-indigo-200">
                {insight.split('**').map((part, i) =>
                    i % 2 === 1 ? <span key={i} className="font-bold underline">{part}</span> : part
                )}
            </p>
        </Card>
    )
}
