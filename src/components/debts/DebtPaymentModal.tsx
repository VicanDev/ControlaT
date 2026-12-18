import { useState, useEffect, useCallback } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { accountService } from '../../services/accounts'
import { useAuth } from '../../context/AuthContext'
import type { Account } from '../../types'
import type { Debt } from '../../types/debt'
import { useCurrency } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'
import { isIOS } from '../../utils/device'
import toast from 'react-hot-toast'
import { getAccountAvailableBalance, validateSufficientBalance } from '../../utils/balanceValidation'

import { Smartphone, Wallet, CreditCard, Banknote } from 'lucide-react'

interface DebtPaymentModalProps {
    isOpen: boolean
    onClose: () => void
    debt: Debt | null
    onConfirm: (debt: Debt, amount: number, accountId: string | null) => Promise<void>
}

export const DebtPaymentModal = ({ isOpen, onClose, debt, onConfirm }: DebtPaymentModalProps) => {
    const { mode } = useWorld()
    const { user } = useAuth()
    const { formatExplicit } = useCurrency()
    const [amount, setAmount] = useState('')
    const [accountId, setAccountId] = useState('')
    const [accounts, setAccounts] = useState<Account[]>([])
    const [loading, setLoading] = useState(false)
    const [loadingAccounts, setLoadingAccounts] = useState(false)

    const loadAccounts = useCallback(async () => {
        setLoadingAccounts(true)
        try {
            const data = await accountService.getAccounts(undefined, mode)
            // Filter: Only show current user's accounts or shared accounts (Excluding Credit Cards)
            const filtered = data.filter(acc => (acc.user_id === user?.id || acc.is_shared) && acc.type !== 'credit')
            setAccounts(filtered)
            if (filtered.length > 0) setAccountId(filtered[0].id)
        } catch (error) {
            console.error('Error loading accounts:', error)
        } finally {
            setLoadingAccounts(false)
        }
    }, [])

    useEffect(() => {
        if (isOpen) {
            loadAccounts()
            if (debt) {
                const remaining = debt.total_amount - (debt.paid_amount || 0)
                setAmount(remaining.toString())
            }
        }
    }, [isOpen, debt, loadAccounts])

    // iOS PWA: al volver al foco con el modal abierto, refrescar saldos/cuentas
    useEffect(() => {
        if (!isIOS() || !isOpen) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadAccounts()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [isOpen, loadAccounts])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!debt || !amount || loading) return

        const numAmount = parseFloat(amount)
        if (isNaN(numAmount) || numAmount <= 0) {
            toast.error('Ingresa un monto válido mayor a 0')
            return
        }

        // 🛡️ REGLA ESTRICTA DE CONTROLAT: Validar saldo disponible de la cuenta
        if (accountId) {
            const selectedAcc = accounts.find(a => a.id === accountId)
            if (selectedAcc) {
                const balanceVal = validateSufficientBalance({
                    account: selectedAcc,
                    amount: numAmount,
                    transactionCurrency: debt.currency || selectedAcc.currency
                })
                if (!balanceVal.isValid && balanceVal.errorMessage) {
                    toast.error(balanceVal.errorMessage, { duration: 6000 })
                    return
                }
            }
        }

        setLoading(true)
        try {
            await onConfirm(debt, numAmount, accountId || null)
            onClose()
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    const getAccountIcon = (type: string) => {
        switch (type) {
            case 'credit': return <CreditCard size={18} />
            case 'debit': return <Smartphone size={18} />
            case 'savings': return <Smartphone size={18} />
            default: return <Banknote size={18} />
        }
    }

    if (!debt) return null
    if (debt.user_id && user?.id && debt.user_id !== user.id) return null

    const remaining = debt.total_amount - (debt.paid_amount || 0)

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Registrar Pago: ${debt.person}`}
        >
            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-gray-100 dark:border-slate-800">
                    <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Monto Pendiente</p>
                    <p className="text-2xl font-black text-gray-900 dark:text-white">
                        {formatExplicit(remaining, (debt.currency || 'PEN') as any)}
                    </p>
                </div>

                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                            Monto a Abonar
                        </label>
                        <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            onWheel={(e) => (e.target as HTMLInputElement).blur()}
                            className="flex h-12 w-full rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-lg font-bold text-slate-700 dark:text-slate-200 focus:border-blue-500 transition-all outline-none"
                            placeholder="0.00"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                            Pagar desde la Cuenta
                        </label>
                        <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700">
                            {loadingAccounts ? (
                                <div className="h-20 flex items-center justify-center">
                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                                </div>
                            ) : (
                                accounts.map(acc => (
                                    <button
                                        key={acc.id}
                                        type="button"
                                        onClick={() => setAccountId(acc.id)}
                                        className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${accountId === acc.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-white dark:bg-slate-900 rounded-xl shadow-sm text-blue-500">
                                                {getAccountIcon(acc.type)}
                                            </div>
                                            <div className="text-left">
                                                <p className="text-sm font-bold text-gray-900 dark:text-white">{acc.name}</p>
                                                <p className="text-[10px] text-gray-500">{acc.type.toUpperCase()}</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                                {formatExplicit(getAccountAvailableBalance(acc), acc.currency as any)}
                                            </p>
                                            {acc.type === 'credit' && (
                                                <p className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">disp.</p>
                                            )}
                                        </div>
                                    </button>
                                ))
                            )}
                            <button
                                type="button"
                                onClick={() => setAccountId('')}
                                className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${!accountId ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700'}`}
                            >
                                <div className="p-2 bg-white dark:bg-slate-900 rounded-xl shadow-sm text-gray-400">
                                    <Wallet size={18} />
                                </div>
                                <div className="text-left">
                                    <p className="text-sm font-bold text-gray-900 dark:text-white">Externo / Efectivo</p>
                                    <p className="text-[10px] text-gray-500">No afecta cuentas registradas</p>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-2xl">
                        Cancelar
                    </Button>
                    <Button type="submit" isLoading={loading} className="flex-[1.5] rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold">
                        Confirmar Pago
                    </Button>
                </div>
            </form>
        </Modal>
    )
}
