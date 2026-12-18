
import { Award, PiggyBank, Receipt, ChevronRight } from 'lucide-react'
import type { Transaction } from '../../types'
import { useNavigate } from 'react-router-dom'
import { Button } from '../ui/Button'
import { useCurrency, convertAmount, type CurrencyCode } from '../../context/CurrencyContext'

interface AchievementsWidgetProps {
    transactions: Transaction[]
}

export function AchievementsWidget({ transactions }: AchievementsWidgetProps) {
    const navigate = useNavigate()
    const { currency, rates } = useCurrency()

    const txCount = transactions.length
    const income = transactions
        .filter(t => t.type === 'income')
        .reduce((acc, curr) => {
            const txCurrency = (curr.currency || currency) as CurrencyCode
            return acc + convertAmount(Number(curr.amount), txCurrency, currency, rates)
        }, 0)
    const expense = transactions
        .filter(t => t.type === 'expense')
        .reduce((acc, curr) => {
            const txCurrency = (curr.currency || currency) as CurrencyCode
            return acc + convertAmount(Number(curr.amount), txCurrency, currency, rates)
        }, 0)
    const savings = income - expense

    const achievements = [
        {
            id: 'first_step',
            title: 'Primer Paso',
            desc: 'Registra tu primera transacción',
            icon: Receipt,
            unlocked: txCount > 0,
            color: 'text-blue-500',
            bg: 'bg-blue-100 dark:bg-blue-900/30'
        },
        {
            id: 'saver',
            title: 'Ahorrador',
            desc: 'Logra tener un saldo positivo',
            icon: PiggyBank,
            unlocked: savings > 0 && txCount > 0,
            color: 'text-emerald-500',
            bg: 'bg-emerald-100 dark:bg-emerald-900/30'
        },
        // Show fewer items in widget
    ]

    const unlockedCount = achievements.filter(a => a.unlocked).length + (txCount >= 5 ? 1 : 0) + (savings >= 1000 ? 1 : 0)

    return (
        <div className="bg-white/40 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-3xl border border-white/20 dark:border-slate-700/50 shadow-sm relative overflow-hidden group">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Award className="text-amber-500" />
                    Logros
                </h3>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/achievements')}
                    className="text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                >
                    Ver Todo <ChevronRight size={16} />
                </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
                {achievements.map((achievement) => {
                    const Icon = achievement.icon
                    return (
                        <div
                            key={achievement.id}
                            className={`p-3 rounded-2xl border flex items-center gap-3 transition-colors ${achievement.unlocked
                                ? 'bg-white/50 dark:bg-slate-700/30 border-white/20 dark:border-slate-600/50'
                                : 'bg-gray-50/50 dark:bg-slate-800/30 border-transparent opacity-60 grayscale'
                                }`}
                        >
                            <div className={`p-1.5 rounded-lg ${achievement.unlocked ? achievement.bg : 'bg-gray-200 dark:bg-slate-700'}`}>
                                <Icon size={16} className={achievement.color} />
                            </div>
                            <div className="min-w-0">
                                <h4 className="font-bold text-xs truncate text-gray-900 dark:text-white">
                                    {achievement.title}
                                </h4>
                                {achievement.unlocked ? (
                                    <p className="text-[10px] text-emerald-600 font-bold">Desbloqueado</p>
                                ) : (
                                    <p className="text-[10px] text-gray-400">Bloqueado</p>
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>

            <div className="text-center">
                <p className="text-xs text-slate-500 mt-2">
                    Has desbloqueado <span className="font-bold text-amber-500">{unlockedCount}</span> logros en total
                </p>
            </div>
        </div>
    )
}
