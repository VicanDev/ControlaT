import { motion, AnimatePresence } from 'framer-motion'
import {
    X,
    GraduationCap,
    TrendingUp,
    Stethoscope,
    ShoppingBag,
    Replace,
    Briefcase,
    ArrowRight,
    CheckCircle2,
    ArrowUpRight,
    ArrowDownLeft
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Debt } from '../../types/debt'
import { useAccounts } from '../../hooks/useAccounts'
import { useCurrency } from '../../context/CurrencyContext'
import { isIOS } from '../../utils/device'

interface PurposeOption {
    id: string
    label: string
    description: string
    icon: any
    color: string
    actionLabel: string
}

const PURPOSES: PurposeOption[] = [
    {
        id: 'education',
        label: 'Educación',
        description: 'Pago de pensiones, cursos o libros.',
        icon: GraduationCap,
        color: 'from-blue-500 to-indigo-600',
        actionLabel: '¿Registrar gasto ahora?'
    },
    {
        id: 'investment',
        label: 'Inversión',
        description: 'Crecimiento de capital o negocios.',
        icon: TrendingUp,
        color: 'from-emerald-500 to-teal-600',
        actionLabel: '¿Vincular a Inversiones?'
    },
    {
        id: 'emergency',
        label: 'Emergencia',
        description: 'Salud o imprevistos urgentes.',
        icon: Stethoscope,
        color: 'from-rose-500 to-red-600',
        actionLabel: '¿Registrar gasto médico?'
    },
    {
        id: 'consumo',
        label: 'Consumo Personal',
        description: 'Compras, ocio o viajes.',
        icon: ShoppingBag,
        color: 'from-amber-500 to-orange-600',
        actionLabel: '¿Registrar compra?'
    },
    {
        id: 'refinance',
        label: 'Refinanciamiento',
        description: 'Pagar otra deuda existente.',
        icon: Replace,
        color: 'from-purple-500 to-violet-600',
        actionLabel: '¿Cerrar deuda anterior?'
    },
    {
        id: 'operational',
        label: 'Gasto Operativo',
        description: 'Alquiler, servicios o insumos.',
        icon: Briefcase,
        color: 'from-slate-600 to-slate-800',
        actionLabel: '¿Registrar gasto fijo?'
    }
]

interface DebtPurposeModalProps {
    isOpen: boolean
    debt: Debt
    onSelect: (purpose: string, autoAction: boolean) => void
    onClose: () => void
}

export function DebtPurposeModal({ isOpen, debt, onSelect, onClose }: DebtPurposeModalProps) {
    const { accounts } = useAccounts()
    const { format } = useCurrency()
    const [selected, setSelected] = useState<string | null>(null)
    const queryClient = useQueryClient()

    // iOS PWA: con modal abierto, refrescar cuentas al volver (saldos sincronizados)
    useEffect(() => {
        if (!isIOS() || !isOpen) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['accounts'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [isOpen, queryClient])

    if (!isOpen) return null

    // Calculate balance impact if debt is linked to an account
    const linkedAccount = accounts.find(a => a.id === debt.account_id)
    const currentBalance = linkedAccount?.balance || 0
    // If payable (borrowed), current = before + amount => before = current - amount
    // If receivable (lent), current = before - amount => before = current + amount
    const beforeBalance = debt.type === 'payable'
        ? currentBalance - debt.total_amount
        : currentBalance + debt.total_amount

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                {/* Backdrop */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-black/60 backdrop-blur-md"
                />

                {/* Content */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="relative bg-white dark:bg-slate-900 rounded-[32px] shadow-2xl w-full max-w-lg overflow-hidden border border-gray-200 dark:border-slate-800 flex flex-col max-h-[90vh]"
                >
                    {/* Progress Bar (Aesthetic) */}
                    <div className="h-1.5 w-full bg-gray-100 dark:bg-slate-800 shrink-0">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: '100%' }}
                            transition={{ duration: 0.5 }}
                            className="h-full bg-primary-500"
                        />
                    </div>

                    <div className="p-8 overflow-y-auto custom-scrollbar">
                        <div className="flex justify-between items-start mb-6">
                            <div className="flex-1">
                                <h2 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                                    <CheckCircle2 className="text-emerald-500 w-7 h-7" />
                                    ¡{debt.total_amount} {debt.currency} Registrados!
                                </h2>

                                {/* Balance Impact View */}
                                {linkedAccount && (
                                    <motion.div
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className="mt-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-between"
                                    >
                                        <div className="flex flex-col">
                                            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-tighter">Antes en {linkedAccount.name}</span>
                                            <span className="text-sm font-medium text-slate-500 line-through decoration-slate-300">{format(beforeBalance)}</span>
                                        </div>

                                        <div className="flex items-center text-primary-500 opacity-50">
                                            {debt.type === 'payable' ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
                                        </div>

                                        <div className="flex flex-col text-right">
                                            <span className="text-[10px] text-primary-500 uppercase font-black tracking-tighter">Ahora (Sincronizado)</span>
                                            <span className="text-lg font-black text-slate-900 dark:text-white leading-none">{format(currentBalance)}</span>
                                        </div>
                                    </motion.div>
                                )}

                                <p className="text-slate-500 dark:text-slate-400 mt-4 font-medium">
                                    ¿Cuál es el propósito de este dinero?
                                </p>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors shrink-0"
                            >
                                <X size={20} className="text-slate-400" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                            {PURPOSES.map((purpose) => (
                                <button
                                    key={purpose.id}
                                    onClick={() => setSelected(purpose.id)}
                                    className={`group relative flex items-center p-4 rounded-2xl border-2 transition-all ${selected === purpose.id
                                        ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-900/10'
                                        : 'border-gray-100 dark:border-slate-800 hover:border-primary-200 dark:hover:border-primary-900/30 bg-gray-50/50 dark:bg-slate-800/50'
                                        }`}
                                >
                                    <div className={`p-3 rounded-xl bg-gradient-to-br ${purpose.color} text-white shadow-lg shadow-indigo-500/20`}>
                                        <purpose.icon size={22} />
                                    </div>
                                    <div className="ml-4 text-left flex-1">
                                        <p className="font-bold text-slate-900 dark:text-white leading-tight">
                                            {purpose.label}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                            {purpose.description}
                                        </p>
                                    </div>
                                    {selected === purpose.id && (
                                        <motion.div
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            className="bg-primary-500 text-white rounded-full p-1"
                                        >
                                            <CheckCircle2 size={16} />
                                        </motion.div>
                                    )}
                                </button>
                            ))}
                        </div>

                        <div className="mt-8 flex flex-col gap-3">
                            <AnimatePresence>
                                {selected && (
                                    <motion.button
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        onClick={() => onSelect(selected, true)}
                                        className="w-full py-4 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white font-black flex items-center justify-center gap-2 shadow-xl shadow-primary-500/30 transition-all active:scale-95"
                                    >
                                        {PURPOSES.find(p => p.id === selected)?.actionLabel}
                                        <ArrowRight size={18} />
                                    </motion.button>
                                )}
                            </AnimatePresence>

                            <button
                                onClick={() => selected ? onSelect(selected, false) : onClose()}
                                className="w-full py-4 rounded-2xl text-slate-500 dark:text-slate-400 font-bold hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                {selected ? 'Solo guardar categoría' : 'Cerrar'}
                            </button>
                        </div>
                    </div>

                    <div className="bg-gray-50 dark:bg-slate-800/50 p-4 text-center">
                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest flex items-center justify-center gap-2">
                            <TrendingUp size={10} /> Potenciado por el Motor de Precisión ControlaT
                        </p>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    )
}
