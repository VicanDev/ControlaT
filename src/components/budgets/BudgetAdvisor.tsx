import { useState, useEffect } from 'react'
import { budgetService } from '../../services/budgets'

import { AlertCircle, ArrowRight } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'
import { Card } from '../ui/Card'

export function BudgetAdvisor() {
    const { format: formatMoney } = useCurrency()
    const [suggestion, setSuggestion] = useState<{ categoryName: string; currentLimit: number; suggestedLimit: number; reason: string } | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        analyzeBudgets()
    }, [])

    const analyzeBudgets = async () => {
        try {
            const today = new Date()
            const budgets = await budgetService.getBudgets(today)

            // Simple Logic: Find a budget where spending is consistently > 90% or > 100%?
            // Or where user spent 150% in previous months?
            // Let's stick to "Current Status" for safety in this demo

            const criticalBudget = budgets.find(b => (b.percentage || 0) > 90)

            if (criticalBudget && criticalBudget.category) {
                // Suggest 20% increase
                setSuggestion({
                    categoryName: criticalBudget.category.name,
                    currentLimit: criticalBudget.amount,
                    suggestedLimit: criticalBudget.amount * 1.2,
                    reason: `Has consumido el ${(criticalBudget.percentage || 0).toFixed(0)}% de tu presupuesto. Considera ajustarlo para no quedarte en cero.`
                })
            } else {
                // Nothing critical? Suggest savings?
                // Logic: if spending is < 50% end of month?
                // Skip for now, focus on Critical Alerts
                setSuggestion(null)
            }

        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    if (loading || !suggestion) return null

    return (
        <Card className="p-4 bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-800">
            <div className="flex items-start gap-3">
                <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-full text-orange-600">
                    <AlertCircle size={20} />
                </div>
                <div className="flex-1">
                    <h4 className="font-bold text-gray-900 dark:text-white mb-1">
                        Ajuste de Presupuesto Sugerido
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                        {suggestion.reason}
                    </p>

                    <div className="flex items-center gap-4 text-sm font-medium">
                        <div className="text-gray-500 line-through">
                            {formatMoney(suggestion.currentLimit)}
                        </div>
                        <ArrowRight size={16} className="text-gray-400" />
                        <div className="text-orange-600 dark:text-orange-400 font-bold">
                            {formatMoney(suggestion.suggestedLimit)}
                        </div>
                    </div>
                </div>
            </div>
        </Card>
    )
}
