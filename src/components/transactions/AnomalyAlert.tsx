import { useState, useEffect } from 'react'
import { transactionService } from '../../services/transactions'
import { AlertTriangle, TrendingUp } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'


interface AnomalyAlertProps {
    amount: number
    categoryId: string
    type: 'income' | 'expense'
}

export function AnomalyAlert({ amount, categoryId, type }: AnomalyAlertProps) {
    const { format: formatMoney } = useCurrency()
    const [average, setAverage] = useState<number | null>(null)
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (type !== 'expense' || !categoryId || amount <= 0) {
            setAverage(null)
            return
        }

        checkAnomaly()
    }, [amount, categoryId, type])

    const checkAnomaly = async () => {
        setLoading(true)
        try {
            // In a real app, you might want to optimize this query or store stats
            // For now, we fetch all and filter client side - fast enough for < 1000 items
            const transactions = await transactionService.getTransactions()

            const categoryTransactions = transactions.filter(t =>
                t.category_id === categoryId &&
                t.type === 'expense'
            )

            if (categoryTransactions.length < 3) {
                // Not enough data to establish a pattern
                setAverage(null)
                return
            }

            const sum = categoryTransactions.reduce((acc, t) => acc + Number(t.amount), 0)
            const avg = sum / categoryTransactions.length
            setAverage(avg)

        } catch (error) {
            console.error('Error checking anomaly', error)
        } finally {
            setLoading(false)
        }
    }

    if (!average || loading) return null

    // Threshold: 2x the average? Or maybe 1.5x + fixed buffer?
    // Let's go with 2x for "Anomaly"
    const threshold = average * 2

    if (amount > threshold) {
        return (
            <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-200 animate-in fade-in slide-in-from-top-2 duration-300">
                <AlertTriangle className="shrink-0 mt-0.5" size={18} />
                <div className="text-sm">
                    <p className="font-bold">Gasto inusual detectado</p>
                    <p>Este monto es {((amount / average) * 100 - 100).toFixed(0)}% mayor a tu promedio de {formatMoney(average)} para esta categoría.</p>
                </div>
            </div>
        )
    }

    // Positive reinforcement? If saving?
    // If amount < average * 0.5
    if (amount < average * 0.5 && amount > 0) {
        return (
            <div className="flex items-start gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-200 animate-in fade-in slide-in-from-top-2 duration-300">
                <TrendingUp className="shrink-0 mt-0.5 text-emerald-600" size={18} />
                <div className="text-sm">
                    <p className="font-bold">¡Buen ahorro!</p>
                    <p>Estás gastando mucho menos que tu promedio habitual de {formatMoney(average)}.</p>
                </div>
            </div>
        )
    }

    return null
}
