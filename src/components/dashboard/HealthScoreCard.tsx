import { useMemo } from 'react'
import { Activity, AlertTriangle, CheckCircle2, HelpCircle, X, PiggyBank, TrendingDown, Zap } from 'lucide-react'
import { useState } from 'react'
import type { Transaction } from '../../types'

interface HealthScoreCardProps {
    transactions: Transaction[]
}

export function HealthScoreCard({ transactions }: HealthScoreCardProps) {
    const [showHelp, setShowHelp] = useState(false)
    const score = useMemo(() => {
        if (transactions.length === 0) return 50 // New user neutral start

        // CRITICAL FIX: Apply exchange_rate for accurate score calculation
        const income = transactions
            .filter(t => t.type === 'income')
            .reduce((acc, curr) => acc + (Number(curr.amount) * (Number(curr.exchange_rate) || 1)), 0)
        const expense = transactions
            .filter(t => t.type === 'expense')
            .reduce((acc, curr) => acc + (Number(curr.amount) * (Number(curr.exchange_rate) || 1)), 0)

        let points = 100 // Empieza perfecto

        // 1. Regla de Déficit (Gastar más de lo que ganas es crítico)
        if (expense > income && income > 0) {
            points -= 40
        }

        // 2. Regla de Ahorro (Idealmente ahorrar 20%)
        const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0
        if (savingsRate < 0) {
            // Ya penalizado arriba
        } else if (savingsRate < 10) {
            points -= 20
        } else if (savingsRate < 20) {
            points -= 10
        }

        // 3. Regla de Frecuencia (Usar la app)
        // 3. Regla de Frecuencia (Usar la app)
        // (Simplificado: si hay transacciones este mes)
        const hasRecentActivity = transactions.some(t => {
            // Fix: Use strict local date parsing
            const [y, m, d] = t.date.split('-').map(Number)
            // Or import helper, but inline is safer if I'm not sure about relative paths matching perfectly
            // Let's use inline to be robust and minimal changes
            const date = new Date(y, m - 1, d)
            const now = new Date()
            return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
        })
        if (!hasRecentActivity) points -= 10

        return Math.max(0, Math.min(100, points))
    }, [transactions])

    const getStatus = (s: number) => {
        if (s >= 80) return { label: 'Excelente', color: 'text-emerald-500', bg: 'bg-emerald-500', icon: CheckCircle2, text: 'Tu salud financiera es envidiable. ¡Sigue así!' }
        if (s >= 50) return { label: 'Estable', color: 'text-yellow-500', bg: 'bg-yellow-500', icon: Activity, text: 'Vas bien, pero podrías ahorrar un poco más.' }
        return { label: 'Crítico', color: 'text-red-500', bg: 'bg-red-500', icon: AlertTriangle, text: 'Tus gastos están superando tus ingresos. ¡Cuidado!' }
    }

    const status = getStatus(score)
    const StatusIcon = status.icon

    return (
        <div className="bg-white/40 dark:bg-slate-800/60 backdrop-blur-xl p-6 rounded-3xl border border-white/20 dark:border-slate-700/50 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Activity className="text-blue-500" size={20} />
                        Salud Financiera
                        <button
                            onClick={() => setShowHelp(!showHelp)}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                        >
                            <HelpCircle size={14} className="text-gray-400" />
                        </button>
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Puntuación basada en tus ahorros.</p>
                </div>
                <div className={`px-3 py-1 rounded-full text-sm font-bold bg-white/50 dark:bg-slate-700/50 border border-gray-100 dark:border-slate-600 ${status.color}`}>
                    {score}/100
                </div>
            </div>

            <div className="relative pt-4 pb-8">
                {/* Progress Bar Background */}
                <div className="h-4 w-full bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    {/* Progress Bar Fill */}
                    <div
                        className={`h-full ${status.bg} transition-all duration-1000 ease-out`}
                        style={{ width: `${score}%` }}
                    />
                </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-white/50 dark:bg-slate-700/30 rounded-2xl border border-white/10 dark:border-slate-600/50">
                <div className={`p-2 rounded-xl bg-white dark:bg-slate-800 shadow-sm ${status.color}`}>
                    <StatusIcon size={24} />
                </div>
                <div>
                    <p className={`font-bold ${status.color}`}>{status.label}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300 leading-tight mt-1">{status.text}</p>
                </div>
            </div>

            {/* Help Overlay */}
            {showHelp && (
                <div className="absolute modal-shadow inset-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm z-20 flex flex-col p-6 animate-in fade-in slide-in-from-bottom-2 duration-200 rounded-3xl">
                    <div className="flex justify-between items-start mb-4">
                        <h5 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <Activity size={18} className="text-blue-500" /> ¿Cómo se calcula?
                        </h5>
                        <button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="space-y-4 text-xs text-gray-600 dark:text-gray-300 overflow-y-auto">
                        <div className="flex gap-3">
                            <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg text-emerald-600"><PiggyBank size={16} /></div>
                            <p><strong>Meta de Ahorro (40%):</strong> Lo ideal es ahorrar el 20% de tus ingresos. Si ahorras menos de 10%, tu puntaje baja.</p>
                        </div>
                        <div className="flex gap-3">
                            <div className="p-2 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600"><TrendingDown size={16} /></div>
                            <p><strong>Regla de Déficit:</strong> Si gastas más de lo que ganas en el mes, pierdes 40 puntos automáticamente.</p>
                        </div>
                        <div className="flex gap-3">
                            <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg text-indigo-600"><Zap size={16} /></div>
                            <p><strong>Consistencia:</strong> Registra movimientos regularmente este mes para mantener 10 puntos de "Actividad".</p>
                        </div>
                        <p className="italic text-[10px] pt-2 border-t border-gray-100 dark:border-slate-800">
                            Un puntaje alto significa que estás construyendo patrimonio y tienes control total sobre tus flujos.
                        </p>
                    </div>
                </div>
            )}
        </div>
    )
}
