
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { playSound } from '../../utils/soundUtils'
import { Modal } from '../ui/Modal'
import { Switch } from '../../components/ui/Switch'
import { LayoutDashboard, Receipt, Wallet, Sparkles, Trophy, PieChart, Activity, Zap, Brain } from 'lucide-react'

export type WidgetId = 'stats_grid' | 'debts_subs' | 'oracle' | 'ai_insights' | 'agent_insights' | 'member_stats' | 'charts' | 'gamification' | 'recent_tx'

/** Por defecto: “Qué revisar hoy” incluido (panel de agentes). El Oráculo sigue siendo opcional (Premium). */
export const DEFAULT_WIDGETS: WidgetId[] = [
    'stats_grid',
    'agent_insights',
    'debts_subs',
    'charts',
    'gamification',
    'recent_tx',
]

interface DashboardCustomizerProps {
    isOpen: boolean
    onClose: () => void
    currentWidgets: WidgetId[]
    onUpdateWidgets: (widgets: WidgetId[]) => void
    isPwaFreeUser?: boolean
}

export function DashboardCustomizer({ isOpen, onClose, currentWidgets, onUpdateWidgets, isPwaFreeUser }: DashboardCustomizerProps) {
    const [tempWidgets, setTempWidgets] = useState<WidgetId[]>(currentWidgets)

    useEffect(() => {
        setTempWidgets(currentWidgets)
    }, [currentWidgets, isOpen])

    const toggleWidget = (id: WidgetId) => {
        playSound('pop')
        setTempWidgets(prev =>
            prev.includes(id)
                ? prev.filter(w => w !== id)
                : [...prev, id]
        )
    }

    const handleSave = () => {
        onUpdateWidgets(tempWidgets)
        onClose()
    }

    const widgetsConfig = [
        { id: 'stats_grid', label: 'Resumen Principal', icon: LayoutDashboard, desc: 'Saldo, Ingresos y Gastos' },
        { id: 'debts_subs', label: 'Compromisos de Pago', icon: Wallet, desc: 'Deudas y Suscripciones' },
        { id: 'oracle', label: 'El Oráculo', icon: Sparkles, desc: 'Predicciones con IA', premium: true },
        { id: 'ai_insights', label: 'Insights Inteligentes', icon: Zap, desc: 'Patrones y gastos inusuales', premium: true },
        { id: 'agent_insights', label: 'Qué revisar hoy', icon: Brain, desc: 'Cerebro de agentes: alertas y qué revisar (puedes apagarlo si prefieres un inicio más simple)' },
        { id: 'member_stats', label: 'Dinámica Familiar', icon: Activity, desc: 'Comparativa de gastos entre miembros', premium: true },
        { id: 'charts', label: 'Gráficos Detallados', icon: PieChart, desc: 'Tendencias y comparativas mensuales' },
        { id: 'gamification', label: isPwaFreeUser ? 'Salud Financiera' : 'Gamificación', icon: Trophy, desc: isPwaFreeUser ? 'Salud y Proyecciones' : 'Salud Financiera, Metas y Logros' },
        { id: 'recent_tx', label: 'Transacciones Recientes', icon: Receipt, desc: 'Últimos movimientos' },
    ].filter(w => !(isPwaFreeUser && w.premium))

    return (
        <Modal title="Personalizar Dashboard" isOpen={isOpen} onClose={onClose}>
            <div className="space-y-6">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    Elige qué bloques ves en Vista general (Resumen, Análisis y Compromisos). Por ejemplo,{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-200">Qué revisar hoy</span> es el panel del
                    cerebro de agentes; puedes ocultarlo aquí si quieres menos información de entrada.
                </p>

                <div className="grid grid-cols-1 gap-3 max-h-[60vh] overflow-y-auto pr-2">
                    {widgetsConfig.map((widget, index) => {
                        const Icon = widget.icon
                        const isEnabled = tempWidgets.includes(widget.id as WidgetId)

                        return (
                            <motion.div
                                key={widget.id}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: index * 0.05 }}
                                className={`flex items-center justify-between p-3 rounded-xl border transition-all ${isEnabled
                                    ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                                    : 'bg-transparent border-transparent opacity-60'
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-lg ${isEnabled ? 'bg-blue-100 dark:bg-blue-900/20 text-blue-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                                        <Icon size={20} />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-sm text-slate-900 dark:text-white">{widget.label}</p>
                                        <p className="text-xs text-slate-500">{widget.desc}</p>
                                    </div>
                                </div>
                                <Switch
                                    checked={isEnabled}
                                    onCheckedChange={() => toggleWidget(widget.id as WidgetId)}
                                />
                            </motion.div>
                        )
                    })}
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-4 py-2 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                    >
                        Guardar Cambios
                    </button>
                </div>
            </div>
        </Modal>
    )
}
