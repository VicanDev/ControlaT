import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { X, Users, History, LogOut, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useCurrency } from '../../context/CurrencyContext'
import { transactionService } from '../../services/transactions'
import { sharedAccountsService } from '../../services/sharedAccountsService'
import { accountService } from '../../services/accounts'
import toast from 'react-hot-toast'
import type { SharedAccount } from '../../types/jointAccount'
import type { Transaction } from '../../types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { parseDateLocal } from '../../utils/dateParser'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface SharedAccountDetailsProps {
    account: SharedAccount
    onClose: () => void
}

export function SharedAccountDetails({ account, onClose }: SharedAccountDetailsProps) {
    const { user } = useAuth()
    const { formatExplicit, format: formatCurrency } = useCurrency()
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [loading, setLoading] = useState(true)
    const [isLeaving, setIsLeaving] = useState(false)
    const [filterUser, setFilterUser] = useState<string | 'all'>('all')

    useEffect(() => {
        loadTransactions()
    }, [account.id])

    const loadTransactions = async () => {
        try {
            const data = await transactionService.getTransactionsByAccount(account.id, 50)
            setTransactions(data)
        } catch (error) {
            console.error('Error loading shared transactions:', error)
        } finally {
            setLoading(false)
        }
    }

    const filteredTransactions = filterUser === 'all'
        ? transactions
        : transactions.filter(t => t.user_id === filterUser)

    const getOwnerName = (userId: string, tx?: Transaction) => {
        // 1. Try to get name from transaction snapshot (persistent history)
        if (tx?.user_profile?.full_name) {
            const firstName = tx.user_profile.full_name.split(' ')[0]
            return tx.user_id === user?.id ? 'Tú' : firstName
        }

        // 2. Fallback to current owners list
        const owner = account.owners.find(o => o.user_id === userId)
        if (owner?.user_id === user?.id) return 'Tú'
        return owner?.user_profile?.full_name?.split(' ')[0] || 'Desconocido'
    }

    const handleLeaveOrDelete = async () => {
        if (!user) return

        const isLastOwner = account.owners.length === 1

        const confirmMessage = isLastOwner
            ? '¿Estás seguro de ELIMINAR esta cuenta mancomunada? Si tiene historial, se archivará. Esta acción es irreversible.'
            : '¿Estás seguro de SALIR de esta cuenta mancomunada? Perderás el acceso pero la cuenta seguirá existiendo para los otros miembros.'

        if (!confirm(confirmMessage)) return

        try {
            setIsLeaving(true)

            if (isLastOwner) {
                // Delete/Archive entire account
                const result: any = await accountService.deleteAccount(account.id)
                if (result.success) {
                    toast.success('Cuenta eliminada correctamente')
                } else {
                    throw new Error(result.message || 'Error al eliminar')
                }
            } else {
                // Leave account (remove self)
                const { error } = await sharedAccountsService.removeOwner(account.id, user.id)
                if (error) throw new Error(error)
                toast.success('Has salido de la cuenta correctamente')
            }

            onClose() // Close modal
            // We assume parent component will refresh check `onSuccess` if needed but `onClose` triggers refresh in parent usually? 
            // Actually parent `Accounts.tsx` listens to `onClose`. We might need to trigger a refresh there.
            // But `Accounts.tsx` re-renders or we can assume user navigates.
            // Ideally `onClose` in parent should just close modal. Parent needs to know to reload.
            // Wait, `onClose` in `Accounts.tsx` just checks `setIsSharedDetailsOpen(false)`.
            // We need a way to tell `Accounts.tsx` to reload. 
            // Ideally we accept an `onUpdate` prop or relying on React Query invalidation might be tricky if not set up here.
            // Let's rely on window reload or just simply reloading accounts if we can interact with queryClient.

            // To be safe, let's reload the page or invalidate queries if we had `queryClient`.
            // Given I don't have `queryClient` here easily without props, I will just close.
            // The USER will see the account gone if they refresh. 
            // BETTER: Add `window.location.reload()` as a fallback or assume `Accounts` page handles it?
            // `Accounts.tsx` fetches on mount. 
            // Let's add a global window event or just refresh for now as a robust solution for this critical action.
            window.location.reload()

        } catch (error) {
            console.error(error)
            toast.error(error instanceof Error ? error.message : 'Error al procesar la solicitud')
        } finally {
            setIsLeaving(false)
        }
    }



    // Dynamic Gradient from CreditCard logic
    const getGradient = () => {
        if (account.color) {
            if (account.color.startsWith('linear-gradient')) return { background: account.color }
            return { background: `linear-gradient(135deg, ${account.color} 0%, ${account.color}dd 100%)` }
        }
        return { background: 'linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)' }
    }

    return (
        <div className="flex flex-col h-full bg-gray-50 dark:bg-slate-900 overflow-hidden">
            {/* Header Card */}
            <div className="relative shrink-0 p-6 pb-8 text-white rounded-b-[2rem] shadow-xl z-10" style={getGradient()}>
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 bg-white/10 backdrop-blur-md rounded-full hover:bg-white/20 transition-colors"
                >
                    <X size={20} className="text-white" />
                </button>

                <div className="flex items-center gap-2 mb-2 opacity-80">
                    <Users size={16} />
                    <span className="text-xs font-bold uppercase tracking-widest">Cuenta Mancomunada</span>
                </div>

                <h2 className="text-3xl font-black tracking-tight mb-1">{account.name}</h2>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold tracking-tighter">
                        {formatExplicit(account.balance, account.currency as any)}
                    </span>
                    <span className="text-sm font-medium opacity-70 uppercase">{account.currency}</span>
                </div>

                {/* Owners List */}
                <div className="absolute -bottom-6 left-6 right-6 flex justify-center">
                    <div className="flex bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-lg border border-gray-100 dark:border-slate-700/50 gap-4 overflow-x-auto max-w-full">
                        {account.owners.map(owner => (
                            <div key={owner.id} className="flex items-center gap-2 shrink-0 px-2">
                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 p-[2px] shadow-sm">
                                    <div className="h-full w-full rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                                        {owner.user_profile?.avatar_url ? (
                                            <img src={owner.user_profile.avatar_url} alt={owner.user_profile?.full_name || ''} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-slate-500">
                                                {owner.user_profile?.full_name?.[0] || '?'}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                        {owner.user_id === user?.id ? 'Tú' : owner.user_profile?.full_name?.split(' ')[0]}
                                    </span>
                                    <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">
                                        {owner.role === 'owner' ? 'Propietario' : 'Titular'}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Content Filters */}
            <div className="mt-10 px-6 pt-4 pb-2 flex justify-between items-center">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <History size={16} />
                    <span className="text-xs font-bold uppercase tracking-wider">Movimientos Recientes</span>
                </div>

                <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 rounded-xl p-1 shadow-sm border border-gray-100 dark:border-slate-700">
                    <button
                        onClick={() => setFilterUser('all')}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-colors ${filterUser === 'all' ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        TODOS
                    </button>
                    {user && (
                        <button
                            onClick={() => setFilterUser(user.id)}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-colors ${filterUser === user.id ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            MIS MOVIMIENTOS
                        </button>
                    )}
                </div>
            </div>

            {/* Transactions List */}
            <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-3 custom-scrollbar">
                {loading ? (
                    <div className="space-y-3 mt-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-20 bg-white dark:bg-slate-800 rounded-2xl animate-pulse" />
                        ))}
                    </div>
                ) : filteredTransactions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-center">
                        <History size={48} className="mb-2 opacity-20" />
                        <p className="text-sm font-medium">No hay movimientos registrados</p>
                    </div>
                ) : (
                    filteredTransactions.map(tx => (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            key={tx.id}
                            className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700/50 flex items-center justify-between"
                        >
                            <div className="flex items-center gap-3">
                                <div className={`h-10 w-10 rounded-full flex items-center justify-center text-lg ${tx.type === 'income'
                                    ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500'
                                    : 'bg-rose-50 dark:bg-rose-900/20 text-rose-500'
                                    }`}>
                                    {getCategoryEmoji(tx.category?.icon, tx.type === 'income' ? '💰' : '💸')}
                                </div>
                                <div>
                                    <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">{tx.description}</h4>
                                    <div className="flex items-center gap-2">
                                        <p className="text-[10px] font-semibold text-slate-400">
                                            {format(parseDateLocal(tx.date), "d 'de' MMMM", { locale: es })}
                                        </p>
                                        <span className="text-[8px] bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-slate-500 dark:text-slate-400 font-bold uppercase">
                                            Por: {getOwnerName(tx.user_id, tx)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className={`font-black tracking-tight ${tx.type === 'income' ? 'text-emerald-500' : 'text-slate-900 dark:text-white'
                                    }`}>
                                    {tx.type === 'expense' ? '-' : '+'}
                                    {formatCurrency(tx.amount)}
                                </p>
                            </div>
                        </motion.div>
                    ))
                )}
            </div>


            {/* Footer Actions */}
            <div className="p-4 bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800">
                <button
                    onClick={handleLeaveOrDelete}
                    disabled={isLeaving}
                    className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-all ${account.owners.length === 1
                        ? 'bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30'
                        : 'bg-orange-50 text-orange-600 hover:bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400 dark:hover:bg-orange-900/30'
                        }`}
                >
                    {isLeaving ? (
                        <span className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
                    ) : account.owners.length === 1 ? (
                        <>
                            <Trash2 size={18} />
                            Eliminar Cuenta Permanentemente
                        </>
                    ) : (
                        <>
                            <LogOut size={18} />
                            Salir de la Cuenta
                        </>
                    )}
                </button>
                {account.owners.length > 1 && (
                    <p className="text-center text-[10px] text-slate-400 mt-2 px-4">
                        Al salir, la cuenta seguirá existiendo para el resto de miembros.
                    </p>
                )}
            </div>
        </div >
    )
}
