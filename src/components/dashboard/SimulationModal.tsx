/**
 * =====================================================
 * CONTROLAT - Modal Simular Escenario (What-If)
 * Solo visible para PRO y TESTER
 * =====================================================
 */

import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { TrendingDown, TrendingUp, Loader2 } from 'lucide-react'
import type { AgentResult } from '../../services/agents'

interface SimulationModalProps {
    isOpen: boolean
    onClose: () => void
    onSimulate: (amount: number, type: 'expense' | 'income') => Promise<AgentResult[]>
    currencySymbol: string
}

export function SimulationModal({ isOpen, onClose, onSimulate, currencySymbol }: SimulationModalProps) {
    const [amount, setAmount] = useState('')
    const [type, setType] = useState<'expense' | 'income'>('expense')
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState<AgentResult[] | null>(null)

    const handleRun = async () => {
        const num = parseFloat(amount.replace(',', '.'))
        if (isNaN(num) || num <= 0) return
        setLoading(true)
        setResult(null)
        try {
            const res = await onSimulate(num, type)
            setResult(res)
        } finally {
            setLoading(false)
        }
    }

    const handleClose = () => {
        setAmount('')
        setResult(null)
        onClose()
    }

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Simular Escenario">
            <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                    Simula un gasto o ingreso para ver cuántos días te alcanzaría el dinero después.
                </p>

                <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Tipo</label>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setType('expense')}
                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border font-medium text-sm transition-all ${
                                type === 'expense'
                                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                        >
                            <TrendingDown size={16} />
                            Gasto
                        </button>
                        <button
                            type="button"
                            onClick={() => setType('income')}
                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border font-medium text-sm transition-all ${
                                type === 'income'
                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                        >
                            <TrendingUp size={16} />
                            Ingreso
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Monto</label>
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">{currencySymbol}</span>
                        <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0.00"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                            className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium"
                        />
                    </div>
                </div>

                <Button
                    onClick={handleRun}
                    disabled={loading || !amount}
                    className="w-full"
                >
                    {loading ? <Loader2 size={18} className="animate-spin" /> : 'Ver cuántos días me alcanza'}
                </Button>

                {result && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Resultado simulado</p>
                        {result.length === 0 ? (
                            <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">
                                Tu dinero te alcanzaría más de 15 días
                            </p>
                        ) : (
                            result.map((r, i) => (
                                <div key={i} className="text-sm">
                                    <p className={`font-semibold ${r.severity === 'critical' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
                                        {r.title}
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-400 mt-0.5">{r.description}</p>
                                    {r.metric && <p className="text-xs font-medium mt-1">{r.metric}</p>}
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </Modal>
    )
}
