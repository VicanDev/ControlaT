import { useMemo, useState } from 'react'
import { Modal } from '../ui/Modal'
import { PrivacyMask } from '../ui/PrivacyMask'
import { useCurrency } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../context/CurrencyContext'
import { useTransactionsByMonth } from '../../hooks/useTransactions'
import { roundToCent } from '../../utils/math'
import type { Budget, Transaction } from '../../types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Button } from '../ui/Button'
import { parseDateLocal } from '../../utils/dateParser'
import { Pencil, CheckCircle, TrendingUp, Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { useAccountProfiles } from '../../hooks/useJointAccount'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface BudgetDetailsModalProps {
    isOpen: boolean
    onClose: () => void
    budget: Budget | null
    currentDate: Date
    onEdit: (budget: Budget) => void
    onDelete: (budget: Budget) => void
}

export function BudgetDetailsModal({ isOpen, onClose, budget, currentDate, onEdit, onDelete }: BudgetDetailsModalProps) {
    const { user } = useAuth()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { formatExplicit } = useCurrency()
    const budgetCurrency = (budget?.currency || 'PEN') as CurrencyCode
    const [isDeleting, setIsDeleting] = useState(false)

    const { data: allTransactions = [], isLoading: loading } = useTransactionsByMonth(isOpen && budget ? currentDate : null)
    const transactions = useMemo(() => {
        if (!budget?.category_id) return []
        return allTransactions.filter((t: Transaction) =>
            t.category_id === budget.category_id && t.type === 'expense'
        )
    }, [allTransactions, budget?.category_id])

    const handleDelete = async () => {
        if (!budget) return
        if (window.confirm('¿Estás seguro de que deseas eliminar este presupuesto?')) {
            try {
                setIsDeleting(true)
                await onDelete(budget)
                onClose()
            } catch (error) {
                console.error(error)
            } finally {
                setIsDeleting(false)
            }
        }
    }

    if (!budget) return null

    const amount = roundToCent(budget.amount)
    const spent = roundToCent(budget.spent || 0)
    const percentage = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0
    const isOverLimit = spent > amount
    const remaining = roundToCent(Math.max(0, amount - spent))

    const isMine = budget.user_id === user?.id
    const isShared = budget.world === 'joint'
    const canManage = isShared || isMine

    const ownerProfile = profiles?.find(p => p.id === budget.user_id)
    const ownerName = ownerProfile?.full_name?.split(' ')[0] || 'tu pareja'

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Detalle: ${budget.category?.name}`}
        >
            <div className="space-y-6">
                {/* Summary Card */}
                <div className={`p-4 rounded-2xl border ${isOverLimit
                    ? 'bg-red-50 border-red-100 dark:bg-red-900/20 dark:border-red-900/50'
                    : 'bg-blue-50 border-blue-100 dark:bg-blue-900/20 dark:border-blue-900/50'
                    }`}>
                    <div className="flex justify-between items-end mb-2">
                        <div>
                            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5">Presupuesto</p>
                            <p className="text-lg font-black text-gray-900 dark:text-white"><PrivacyMask>{formatExplicit(amount, budgetCurrency)}</PrivacyMask></p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5">Gastado</p>
                            <p className={`text-xl font-black tracking-tight ${isOverLimit ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`}>
                                <PrivacyMask>{formatExplicit(spent, budgetCurrency)}</PrivacyMask>
                            </p>
                        </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all duration-500 ${isOverLimit ? 'bg-red-500' : percentage > 85 ? 'bg-amber-500' : 'bg-blue-500'
                                }`}
                            style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                    </div>

                    <div className="flex justify-between mt-2 text-sm">
                        <span className={isOverLimit ? 'text-red-600 dark:text-red-400 font-medium' : 'text-gray-500 dark:text-gray-400'}>
                            {percentage.toFixed(0)}% utilizado
                        </span>
                        <span className="text-gray-500 dark:text-gray-400 font-medium">
                            {isOverLimit ?
                                <span className="flex items-center gap-1">Excedido por <PrivacyMask>{formatExplicit(roundToCent(spent - amount), budgetCurrency)}</PrivacyMask></span>
                                :
                                <span className="flex items-center gap-1">Quedan <PrivacyMask>{formatExplicit(remaining, budgetCurrency)}</PrivacyMask></span>
                            }
                        </span>
                    </div>
                </div>

                {/* Transactions List */}
                <div>
                    <h3 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <TrendingUp size={18} className="text-gray-400" />
                        Historial de Gastos
                    </h3>

                    {loading ? (
                        <div className="text-center py-4 text-gray-500">Cargando transacciones...</div>
                    ) : transactions.length === 0 ? (
                        <div className="text-center py-8 bg-gray-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-gray-200 dark:border-slate-700">
                            <CheckCircle className="mx-auto h-8 w-8 text-emerald-500 mb-2" />
                            <p className="text-gray-500 dark:text-gray-400">No hay gastos registrados en esta categoría este mes.</p>
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                            {transactions.map(tx => (
                                <div key={tx.id} className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-xl border border-gray-100 dark:border-slate-700 shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center text-lg">
                                            {getCategoryEmoji(budget.category?.icon, '💸')}
                                        </div>
                                        <div>
                                            <p className="font-medium text-gray-900 dark:text-white line-clamp-1">{tx.description}</p>
                                            <p className="text-xs text-gray-500">{format(parseDateLocal(tx.date), 'dd MMM, yyyy', { locale: es })}</p>
                                        </div>
                                    </div>
                                    <span className="font-bold text-red-600 dark:text-red-400 whitespace-nowrap">
                                        -<PrivacyMask>{formatExplicit(tx.amount, (tx.currency || 'PEN') as CurrencyCode)}</PrivacyMask>
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="pt-4 border-t border-gray-100 dark:border-slate-800">
                    {canManage ? (
                        <div className="flex justify-between items-center">
                            <Button
                                variant="ghost"
                                onClick={handleDelete}
                                disabled={isDeleting}
                                className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 rounded-xl"
                            >
                                {isDeleting ? 'Eliminando...' : 'Eliminar'}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => onEdit(budget)}
                                className="gap-2 text-blue-600 active:scale-95"
                            >
                                <Pencil size={16} /> Editar Límite
                            </Button>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center gap-2 p-3.5 bg-purple-50 dark:bg-purple-950/30 rounded-xl border border-purple-100 dark:border-purple-900/40 text-xs font-semibold text-purple-700 dark:text-purple-300">
                            <Lock size={14} className="text-purple-500 shrink-0" />
                            <span>Presupuesto personal de <strong>{ownerName}</strong> (Solo lectura)</span>
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    )
}
