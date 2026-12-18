import { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { PrivacyMask } from '../ui/PrivacyMask'
import { accountService } from '../../services/accounts'
import { useAuth } from '../../context/AuthContext'
import type { Account } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'
import { Smartphone, Wallet, CreditCard, Banknote } from 'lucide-react'
import { todayLocal } from '../../utils/dateParser'
import toast from 'react-hot-toast'
import { validateSufficientBalance } from '../../utils/balanceValidation'

interface CreditCardPaymentModalProps {
    isOpen: boolean
    onClose: () => void
    account: Account | null
    onConfirm: (amount: number, fromAccountId: string | null, date: string) => Promise<void>
}

export const CreditCardPaymentModal = ({ isOpen, onClose, account, onConfirm }: CreditCardPaymentModalProps) => {
    const { mode } = useWorld()
    const { user } = useAuth()
    const { formatExplicit } = useCurrency()
    const [amount, setAmount] = useState('')
    const [fromAccountId, setFromAccountId] = useState('')
    const [accounts, setAccounts] = useState<Account[]>([])
    const [loading, setLoading] = useState(false)
    const [loadingAccounts, setLoadingAccounts] = useState(false)

    useEffect(() => {
        if (isOpen) {
            loadAccounts()
            if (account) {
                // Default to paying the full debt (make positive)
                const debt = Math.abs(account.balance || 0)
                setAmount(debt.toString())
            }
        }
    }, [isOpen, account])

    const loadAccounts = async () => {
        setLoadingAccounts(true)
        try {
            const data = await accountService.getAccounts(undefined, mode)
            // Filter: Only show my own accounts or shared ones, and exclude the account being paid
            const filtered = data.filter(acc => acc.id !== account?.id && (acc.user_id === user?.id || acc.is_shared))
            setAccounts(filtered)

            // Auto-select first compatible account (same currency preferred)
            const sameCurrency = filtered.find(a => a.currency === account?.currency && a.type !== 'credit')
            if (sameCurrency) {
                setFromAccountId(sameCurrency.id)
            } else if (filtered.length > 0) {
                // Or just first available
                setFromAccountId(filtered[0].id)
            }
        } catch (error) {
            console.error('Error loading accounts:', error)
        } finally {
            setLoadingAccounts(false)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!account || !amount || loading) return

        if (fromAccountId) {
            const sourceAcc = accounts.find(a => a.id === fromAccountId)
            if (sourceAcc) {
                const check = validateSufficientBalance({
                    account: sourceAcc,
                    amount: parseFloat(amount),
                    transactionCurrency: account.currency || 'PEN'
                })
                if (!check.isValid) {
                    toast.error(check.errorMessage || 'Saldo insuficiente para pagar la tarjeta')
                    return
                }
            }
        }

        setLoading(true)
        try {
            // Use today's date
            const today = todayLocal()
            await onConfirm(parseFloat(amount), fromAccountId || null, today)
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

    if (!account) return null

    const debt = Math.abs(account.balance || 0)

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Pagar Tarjeta: ${account.name}`}
        >
            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-gray-100 dark:border-slate-800">
                    <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Deuda Actual</p>
                    <p className="text-2xl font-black text-gray-900 dark:text-white">
                        <PrivacyMask>{formatExplicit(debt, (account.currency || 'PEN') as any)}</PrivacyMask>
                    </p>
                </div>

                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                            Monto a Pagar
                        </label>
                        <input
                            type="number"
                            step="any"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="flex h-12 w-full rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-lg font-bold text-slate-700 dark:text-slate-200 focus:border-blue-500 transition-all outline-none"
                            placeholder="0.00"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                            Pagar desde
                        </label>
                        <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
                            {loadingAccounts ? (
                                <div className="h-20 flex items-center justify-center">
                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                                </div>
                            ) : (
                                accounts.map(acc => (
                                    <button
                                        key={acc.id}
                                        type="button"
                                        onClick={() => setFromAccountId(acc.id)}
                                        className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${fromAccountId === acc.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700'}`}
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
                                                <PrivacyMask>{formatExplicit(acc.balance, acc.currency as any)}</PrivacyMask>
                                            </p>
                                        </div>
                                    </button>
                                ))
                            )}
                            <button
                                type="button"
                                onClick={() => setFromAccountId('')}
                                className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${!fromAccountId ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700'}`}
                            >
                                <div className="p-2 bg-white dark:bg-slate-900 rounded-xl shadow-sm text-gray-400">
                                    <Wallet size={18} />
                                </div>
                                <div className="text-left">
                                    <p className="text-sm font-bold text-gray-900 dark:text-white">Dinero Externo / Efectivo</p>
                                    <p className="text-[10px] text-gray-500">Solo registra el pago en la tarjeta</p>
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
                        Pagar Tarjeta
                    </Button>
                </div>
            </form>
        </Modal>
    )
}
