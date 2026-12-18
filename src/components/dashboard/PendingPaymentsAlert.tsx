import { useState } from 'react'
import { Bell, CreditCard } from 'lucide-react'
import { usePendingPayments } from '../../hooks/usePendingPayments'
import type { Subscription } from '../../types'
import { QuickPayModal } from './QuickPayModal'
import { useQueryClient } from '@tanstack/react-query'
import { getCategoryEmoji } from '../../utils/categoryIcon'

export function PendingPaymentsAlert() {
    const { pendingSubs, isLoading } = usePendingPayments()
    const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)
    const [isPayModalOpen, setIsPayModalOpen] = useState(false)
    const [isListModalOpen, setIsListModalOpen] = useState(false)
    const queryClient = useQueryClient()

    if (isLoading || pendingSubs.length === 0) return null

    return (
        <div className="mb-6">
            {/* Sleek 1-Line Compact Alert Bar */}
            <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-amber-950/40 border border-amber-500/30 dark:border-amber-500/20 rounded-2xl p-4 shadow-md backdrop-blur-xl flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="bg-amber-500/20 text-amber-600 dark:text-amber-400 p-2 rounded-xl shrink-0 animate-pulse border border-amber-500/30">
                        <Bell className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 text-left">
                        <p className="text-amber-900 dark:text-amber-100 font-extrabold text-sm flex items-center gap-2">
                            Tienes {pendingSubs.length} {pendingSubs.length === 1 ? 'pago pendiente' : 'pagos pendientes'} por confirmar
                        </p>
                        <p className="text-[11px] text-amber-800/80 dark:text-amber-200/70 font-medium truncate">
                            Mantén el saldo de tus cuentas al día en 1 clic
                        </p>
                    </div>
                </div>

                <button
                    onClick={() => setIsListModalOpen(true)}
                    className="w-full sm:w-auto bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 border border-amber-500/40 text-xs font-black px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 active:scale-95 shadow-sm"
                >
                    Ver y Confirmar ({pendingSubs.length})
                    <CreditCard size={14} />
                </button>
            </div>

            {/* Modal de Lista Completa de Pagos Pendientes */}
            {isListModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div className="flex items-center gap-2">
                                <Bell className="w-5 h-5 text-amber-500 animate-pulse" />
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                                    Pagos Pendientes ({pendingSubs.length})
                                </h3>
                            </div>
                            <button
                                onClick={() => setIsListModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg transition-colors text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            Confirma los servicios que ya pagaste para actualizar tus saldos y gráficos automáticamente.
                        </p>

                        <div className="space-y-2.5 max-h-[350px] overflow-y-auto custom-scrollbar pr-1">
                            {pendingSubs.map(sub => (
                                <div key={sub.id} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/50 shadow-sm">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center text-lg shrink-0 border border-slate-200 dark:border-slate-600">
                                            {getCategoryEmoji(sub.category?.icon, '📝')}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 dark:text-white text-sm truncate">{sub.description}</p>
                                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Vence el día {sub.billing_day}</p>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => {
                                            setSelectedSub(sub)
                                            setIsPayModalOpen(true)
                                        }}
                                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 shrink-0 active:scale-95 shadow-md shadow-emerald-600/20"
                                    >
                                        Confirmar
                                        <CreditCard size={14} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Pago Individual */}
            <QuickPayModal
                isOpen={isPayModalOpen}
                onClose={() => setIsPayModalOpen(false)}
                subscription={selectedSub}
                onSuccess={() => {
                    queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
                    queryClient.invalidateQueries({ queryKey: ['transactions'] })
                    queryClient.invalidateQueries({ queryKey: ['accounts'] })
                    if (pendingSubs.length <= 1) {
                        setIsListModalOpen(false)
                    }
                }}
            />
        </div>
    )
}
