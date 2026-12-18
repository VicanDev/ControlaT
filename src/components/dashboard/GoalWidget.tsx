import { useState, useEffect } from 'react'
import { goalService } from '../../services/goals'
import { Trophy, ArrowRight, HelpCircle, X, Target } from 'lucide-react'
import { useCurrency, convertAmount } from '../../context/CurrencyContext'
import { useNavigate } from 'react-router-dom'
import type { CurrencyCode } from '../../types'

interface Goal {
    id: string
    target_amount: number
    current_amount: number
    currency?: CurrencyCode
}

export function GoalWidget() {
    const { format: formatMoney, currency: userCurrency, rates } = useCurrency()
    const navigate = useNavigate()
    const [goals, setGoals] = useState<Goal[]>([])
    const [loading, setLoading] = useState(true)
    const [showHelp, setShowHelp] = useState(false)

    useEffect(() => {
        async function fetchGoals() {
            try {
                const data = await goalService.getGoals()
                setGoals((data || []) as Goal[])
            } catch (e) {
                console.error(e)
            } finally {
                setLoading(false)
            }
        }
        fetchGoals()
    }, [])

    if (loading || goals.length === 0) return null

    const totalSavedRaw = goals.reduce((acc, g) => {
        const cur = (g.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(g.current_amount, cur, userCurrency, rates)
    }, 0)
    const totalSaved = Math.round(totalSavedRaw * 100) / 100

    const totalTargetRaw = goals.reduce((acc, g) => {
        const cur = (g.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(g.target_amount, cur, userCurrency, rates)
    }, 0)
    const totalTarget = Math.round(totalTargetRaw * 100) / 100

    const totalProgress = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0

    return (
        <div
            onClick={() => navigate('/goals')}
            className="group relative overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-6 text-white cursor-pointer shadow-lg hover:shadow-xl transition-all duration-300"
        >
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                <Trophy size={100} />
            </div>

            <div className="relative z-10">
                <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-lg flex items-center gap-2">
                        <Trophy size={20} className="text-emerald-200" />
                        Metas de Ahorro
                        <button
                            onClick={(e) => {
                                e.stopPropagation()
                                setShowHelp(!showHelp)
                            }}
                            className="p-1 hover:bg-emerald-500/30 rounded-full transition-colors"
                        >
                            <HelpCircle size={14} className="text-emerald-300" />
                        </button>
                    </h3>
                    <ArrowRight size={20} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                </div>

                <div className="mb-4">
                    <span className="text-3xl font-bold tracking-tight">{formatMoney(totalSaved)}</span>
                    <span className="text-emerald-200 text-sm ml-2">/ {formatMoney(totalTarget)}</span>
                </div>

                <div className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-emerald-100">
                        <span>Progreso Global</span>
                        <span>{totalProgress.toFixed(0)}%</span>
                    </div>
                    <div className="w-full bg-black/20 h-2 rounded-full overflow-hidden backdrop-blur-sm">
                        <div
                            className="bg-white h-full rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                            style={{ width: `${Math.min(totalProgress, 100)}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Help Overlay */}
            {showHelp && (
                <div className="absolute inset-0 bg-emerald-900/95 backdrop-blur-sm z-20 flex flex-col p-6 animate-in fade-in zoom-in duration-200 rounded-3xl">
                    <div className="flex justify-between items-start mb-4">
                        <h5 className="font-bold text-white flex items-center gap-2">
                            <Target size={18} className="text-emerald-300" /> ¿Qué es esto?
                        </h5>
                        <button
                            onClick={(e) => {
                                e.stopPropagation()
                                setShowHelp(false)
                            }}
                            className="text-emerald-300 hover:text-white"
                        >
                            <X size={20} />
                        </button>
                    </div>
                    <div className="space-y-4 text-sm text-emerald-50 overflow-y-auto">
                        <p>
                            Este widget resume tu camino hacia la **libertad financiera**:
                        </p>
                        <ul className="list-disc pl-4 space-y-2">
                            <li><strong>Progreso Global:</strong> Es el promedio ponderado de cuánto has ahorrado en todas tus metas activas.</li>
                            <li><strong>Ahorro Total:</strong> La suma de dinero que tienes reservada específicamente para tus sueños y emergencias.</li>
                        </ul>
                        <p className="text-xs text-emerald-300 italic pt-2 border-t border-emerald-800">
                            Haz clic en la tarjeta para gestionar metas individuales o crear una nueva.
                        </p>
                    </div>
                </div>
            )}
        </div>
    )
}
