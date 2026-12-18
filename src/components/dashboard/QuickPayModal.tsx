import { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { useAccounts } from '../../hooks/useAccounts'
import { useAuth } from '../../context/AuthContext'
import { subscriptionService } from '../../services/subscriptions'
import type { Subscription } from '../../types'
import toast from 'react-hot-toast'
import { DollarSign, Calendar, Wallet, CreditCard, Landmark, PiggyBank, Info, Check, AlertTriangle } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'
import { todayLocal } from '../../utils/dateParser'
import { getAccountAvailableBalance, validateSufficientBalance } from '../../utils/balanceValidation'

interface QuickPayModalProps {
    isOpen: boolean
    onClose: () => void
    subscription: Subscription | null
    onSuccess: () => void
}

export function QuickPayModal({ isOpen, onClose, subscription, onSuccess }: QuickPayModalProps) {
    const { mode } = useWorld()
    const { user } = useAuth()
    const { accounts: allAccounts, isLoading: loadingAccounts } = useAccounts(mode)
    const { symbol, formatExplicit } = useCurrency()
    
    // Filter accounts: only show my own accounts or explicitly shared accounts
    // This follows the rule: "Persona 1 cannot pay with Persona 2's accounts"
    const accounts = allAccounts.filter(acc => acc.user_id === user?.id || acc.is_shared)

    const [amount, setAmount] = useState('')
    const [accountId, setAccountId] = useState('')
    const [date, setDate] = useState(todayLocal())
    const [loading, setLoading] = useState(false)

    const numAmount = Number(amount) || 0
    const selectedAccount = accounts.find(a => a.id === accountId)
    const balanceValidation = selectedAccount
        ? validateSufficientBalance({
            account: selectedAccount,
            amount: numAmount,
            transactionCurrency: subscription?.currency || selectedAccount.currency
        })
        : null

    const isBalanceInsufficient = Boolean(selectedAccount && numAmount > 0 && balanceValidation && !balanceValidation.isValid)

    useEffect(() => {
        if (isOpen && subscription) {
            setAmount(subscription.amount.toString())
            // Pre-select first valid account that has enough balance, or first account
            if (accounts.length > 0 && !accountId) {
                const subAmt = Number(subscription.amount) || 0
                const fundedAcc = accounts.find(a => getAccountAvailableBalance(a) >= subAmt)
                setAccountId(fundedAcc?.id || accounts[0].id)
            }
        }
    }, [isOpen, subscription, accounts, accountId])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!subscription) return

        if (!accountId) {
            toast.error('Por favor selecciona una cuenta de origen')
            return
        }

        if (!selectedAccount) {
            toast.error('Cuenta seleccionada no válida')
            return
        }

        // 🛡️ REGLA ESTRICTA DE CONTROLAT: Bloquear pagos si no hay saldo disponible
        if (isBalanceInsufficient && balanceValidation?.errorMessage) {
            toast.error(balanceValidation.errorMessage, { duration: 6000 })
            return
        }

        try {
            setLoading(true)

            const paymentMethod = selectedAccount?.type === 'credit' ? 'card' : 'cash'

            await subscriptionService.paySubscription(subscription, {
                amount: Number(amount),
                accountId: accountId,
                paymentMethod: paymentMethod,
                date: new Date(date)
            })

            toast.success(`Pago de ${subscription.description} registrado!`)
            onSuccess()
            onClose()
        } catch (error) {
            console.error(error)
            toast.error('Error al registrar el pago')
        } finally {
            setLoading(false)
        }
    }

    const getAccountIcon = (type: string) => {
        switch (type) {
            case 'credit': return <CreditCard className="w-4 h-4" />
            case 'debit': return <Landmark className="w-4 h-4" />
            case 'savings': return <PiggyBank className="w-4 h-4" />
            default: return <Wallet className="w-4 h-4" />
        }
    }

    const getBgStyle = (acc: any) => {
        if (!acc.color) return { backgroundColor: '#2563eb' }
        if (acc.color.startsWith('#')) return { backgroundColor: acc.color }
        return { background: acc.color }
    }

    if (!subscription) return null

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Registrar Pago: ${subscription.description}`}
        >
            <form onSubmit={handleSubmit} className="space-y-5">

                {/* Info Display Banner */}
                <div className="bg-blue-500/10 dark:bg-blue-950/40 border border-blue-500/30 dark:border-blue-500/30 p-3.5 rounded-2xl flex items-start gap-3">
                    <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-blue-950 dark:text-blue-100 font-medium leading-relaxed">
                        Estás confirmando que realizaste este pago manualmente. Se creará la transacción y se actualizará la fecha de próximo cobro.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Amount */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider mb-2">
                            <DollarSign className="inline w-3.5 h-3.5 mr-1 text-blue-500 dark:text-blue-400" />
                            Monto Pagado
                        </label>
                        <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600 dark:text-gray-300 font-black text-sm select-none">
                                {symbol}
                            </span>
                            <input
                                type="number"
                                step="any"
                                required
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="w-full pl-9 pr-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/90 text-gray-900 dark:text-white font-bold text-base focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500"
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    {/* Date */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider mb-2">
                            <Calendar className="inline w-3.5 h-3.5 mr-1 text-blue-500 dark:text-blue-400" />
                            Fecha de Pago
                        </label>
                        <input
                            type="date"
                            required
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/90 text-gray-900 dark:text-white font-bold text-base focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all dark:[color-scheme:dark]"
                        />
                    </div>
                </div>

                {/* Account Selector */}
                <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider mb-2">
                        <Wallet className="inline w-3.5 h-3.5 mr-1 text-blue-500 dark:text-blue-400" />
                        ¿Con qué cuenta pagaste?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                        {loadingAccounts ? (
                            <div className="col-span-full py-6 text-center text-xs text-gray-400 animate-pulse">
                                Cargando cuentas...
                            </div>
                        ) : accounts.map(account => {
                            const isSelected = accountId === account.id
                            const avail = getAccountAvailableBalance(account)
                            const hasEnough = numAmount <= 0 || avail >= numAmount

                            return (
                                <button
                                    key={account.id}
                                    type="button"
                                    onClick={() => setAccountId(account.id)}
                                    className={`
                                        w-full p-3 rounded-2xl border-2 transition-all flex items-center gap-3 text-left relative overflow-hidden
                                        ${isSelected
                                            ? (!hasEnough
                                                ? 'border-red-500 bg-red-50/90 dark:bg-red-950/40 shadow-sm'
                                                : 'border-blue-500 bg-blue-50/90 dark:bg-blue-950/50 shadow-sm')
                                            : (!hasEnough
                                                ? 'border-red-200/60 dark:border-red-900/30 bg-white/50 dark:bg-slate-800/40 opacity-75 hover:opacity-100'
                                                : 'border-gray-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/60 hover:border-gray-300 dark:hover:border-slate-600')}
                                    `}
                                >
                                    <div
                                        className="w-9 h-9 rounded-xl shadow-sm flex items-center justify-center text-white shrink-0 relative overflow-hidden"
                                        style={getBgStyle(account)}
                                    >
                                        <div className="absolute inset-0 bg-black/15" />
                                        <div className="relative z-10">{getAccountIcon(account.type)}</div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className={`font-bold text-sm truncate ${
                                            isSelected
                                                ? (!hasEnough ? 'text-red-900 dark:text-red-200' : 'text-blue-950 dark:text-blue-100')
                                                : 'text-gray-900 dark:text-white'
                                        }`}>
                                            {account.name}
                                        </div>
                                        <div className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold truncate flex items-center gap-1.5">
                                            <span>{formatExplicit(avail, account.currency)} disp.</span>
                                            {!hasEnough && (
                                                <span className="text-[10px] text-red-600 dark:text-red-400 font-extrabold uppercase bg-red-100 dark:bg-red-950/60 px-1.5 py-0.5 rounded-md">
                                                    Insuficiente
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                                        isSelected
                                            ? (!hasEnough
                                                ? 'border-red-600 dark:border-red-400 bg-red-600 dark:bg-red-500'
                                                : 'border-blue-600 dark:border-blue-400 bg-blue-600 dark:bg-blue-500')
                                            : 'border-gray-300 dark:border-slate-600 bg-transparent'
                                    }`}>
                                        {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                                    </div>
                                </button>
                            )
                        })}
                    </div>
                    {!loadingAccounts && accounts.length === 0 && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-2 font-medium">
                            No tienes cuentas registradas. Crea una cuenta primero.
                        </p>
                    )}
                </div>

                {/* Insufficient Funds Warning Banner */}
                {isBalanceInsufficient && balanceValidation?.errorMessage && (
                    <div className="bg-red-500/10 dark:bg-red-950/40 border border-red-500/40 p-3.5 rounded-2xl flex items-start gap-2.5 text-red-800 dark:text-red-200 text-xs font-bold animate-in fade-in duration-200">
                        <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        <span>{balanceValidation.errorMessage}</span>
                    </div>
                )}

                <div className="flex gap-3 pt-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        className="flex-1 border-gray-300 dark:border-slate-700 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 font-bold"
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        className={`flex-1 font-bold shadow-lg transition-all ${
                            isBalanceInsufficient
                                ? 'bg-red-600/80 hover:bg-red-600 text-white shadow-red-500/20 cursor-not-allowed opacity-60'
                                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/25'
                        }`}
                        disabled={loading || !accountId || isBalanceInsufficient}
                    >
                        {loading ? 'Procesando...' : isBalanceInsufficient ? 'Saldo Insuficiente ⚠️' : 'Confirmar Pago ✅'}
                    </Button>
                </div>
            </form>
        </Modal>
    )
}


