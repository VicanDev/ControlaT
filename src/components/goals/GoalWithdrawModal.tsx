import { useState, useEffect, useCallback } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { transactionService } from '../../services/transactions'
import { goalService } from '../../services/goals'
import { accountService } from '../../services/accounts'
import { useAuth } from '../../context/AuthContext'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import type { Goal } from '../../services/goals'
import type { Account, CurrencyCode } from '../../types'
import { ArrowLeftRight, AlertCircle } from 'lucide-react'
import { todayLocal } from '../../utils/dateParser'
import { getCurrencySymbol } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'
import { AccountSelector } from '../accounts/AccountSelector'

interface GoalWithdrawModalProps {
    isOpen: boolean
    onClose: () => void
    goal: Goal | null
    onSuccess: () => void
}

export function GoalWithdrawModal({ isOpen, onClose, goal, onSuccess }: GoalWithdrawModalProps) {
    const { mode } = useWorld()
    const { user } = useAuth()
    const queryClient = useQueryClient()
    const [amount, setAmount] = useState('')
    const [destinationAccountId, setDestinationAccountId] = useState('')
    const [accounts, setAccounts] = useState<Account[]>([])
    const [loading, setLoading] = useState(false)
    const [exchangeRate, setExchangeRate] = useState('')

    const loadAccounts = useCallback(async () => {
        try {
            const data = await accountService.getAccounts(undefined, mode)
            // Filter: Only show my own accounts or shared ones
            const filtered = data.filter(acc => acc.user_id === user?.id || acc.is_shared)
            setAccounts(filtered.filter(a => a.is_active && ['savings', 'debit', 'cash'].includes(a.type)))
        } catch (error) {
            console.error('Error loading accounts:', error)
        }
    }, [])

    useEffect(() => {
        if (isOpen) {
            loadAccounts()
            setAmount('')
            setDestinationAccountId('')
            setExchangeRate('')
        }
    }, [isOpen, loadAccounts])


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!user || !goal) return

        const withdrawAmount = parseFloat(amount)
        if (isNaN(withdrawAmount) || withdrawAmount <= 0) {
            toast.error('Monto inválido')
            return
        }

        if (withdrawAmount > goal.current_amount) {
            toast.error('No puedes retirar más de lo ahorrado')
            return
        }

        if (!destinationAccountId) {
            toast.error('Selecciona una cuenta de destino')
            return
        }

        setLoading(true)
        try {
            // 1. Get Destination Account
            const destAccount = accounts.find(a => a.id === destinationAccountId)
            if (!destAccount) throw new Error('Cuenta no encontrada')

            // 2. Handle Currency Conversion
            let finalAmount = withdrawAmount
            let rate = 1

            if (goal.currency !== destAccount.currency) {
                rate = parseFloat(exchangeRate)
                if (isNaN(rate) || rate <= 0) {
                    toast.error('Ingresa un tipo de cambio válido')
                    setLoading(false)
                    return
                }
                finalAmount = withdrawAmount * rate
            }

            // 3. Find or Create "Retorno de Ahorro" Category
            const categories = await transactionService.getCategories()
            let returnCategory = categories.find(c =>
                c.name === 'Retorno de Ahorro' && c.type === 'income'
            )

            if (!returnCategory) {
                returnCategory = await transactionService.createCategory({
                    name: 'Retorno de Ahorro',
                    type: 'income',
                    icon: '↩️',
                    user_id: user.id
                })
            }

            // 4. Create Income Transaction
            const tx = await transactionService.addTransaction({
                description: `Retiro de Meta: ${goal.name}`,
                amount: finalAmount,
                type: 'income',
                date: todayLocal(),
                category_id: returnCategory.id,
                account_id: destAccount.id,
                user_id: user.id,
                currency: destAccount.currency as CurrencyCode,
                exchange_rate: 1,
                world: (goal as any).world || 'personal'
            })

            // 5. Log Goal Withdrawal (Negative Log)
            await goalService.registerGoalLog({
                goal_id: goal.id,
                transaction_id: tx.id,
                amount_goal_currency: -withdrawAmount, // Negative to reduce balance
                amount_source_currency: finalAmount,
                source_currency: destAccount.currency as CurrencyCode,
                exchange_rate: rate,
                description: `Retiro hacia cuenta: ${destAccount.name}`
            })

            // 6. Update Goal Amount (redondeo financiero a 2 decimales)
            const newAmount = Math.round((goal.current_amount - withdrawAmount) * 100) / 100
            await goalService.updateGoalAmount(goal.id, newAmount)

            // 7. Refresh Data
            await queryClient.invalidateQueries({ queryKey: ['goals'] })
            await queryClient.invalidateQueries({ queryKey: ['accounts'] })
            await queryClient.invalidateQueries({ queryKey: ['transactions'] })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })

            toast.success('¡Retiro exitoso! El dinero ya está en tu cuenta. 💸')
            onSuccess()
            onClose()

        } catch (error) {
            console.error(error)
            toast.error('Error al procesar el retiro')
        } finally {
            setLoading(false)
        }
    }

    if (!goal) return null

    const destAccount = accounts.find(a => a.id === destinationAccountId)
    const needsExchangeRate = destAccount && destAccount.currency !== goal.currency

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Disponer de Ahorro">
            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-2xl border border-amber-100 dark:border-amber-900/30 flex gap-3 items-start">
                    <AlertCircle className="text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" size={20} />
                    <div>
                        <p className="text-sm font-bold text-amber-800 dark:text-amber-200">Estás retirando dinero de tu meta.</p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                            Este dinero saldrá de la meta "{goal.name}" y se sumará a la cuenta que elijas como un ingreso "Retorno de Ahorro".
                        </p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 dark:text-gray-300">
                            Monto a Retirar ({goal.currency})
                        </label>
                        <div className="relative">
                            <Input
                                type="number"
                                value={amount}
                                onChange={e => setAmount(e.target.value)}
                                placeholder="0.00"
                                max={goal.current_amount}
                                className="pl-8 text-lg font-bold"
                                required
                            />
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">
                                {getCurrencySymbol((goal.currency || 'PEN') as CurrencyCode)}
                            </span>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                                Max: {getCurrencySymbol((goal.currency || 'PEN') as CurrencyCode)} {goal.current_amount.toLocaleString()}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                        <AccountSelector
                            value={destinationAccountId}
                            onChange={setDestinationAccountId}
                            scope="mine_or_shared"
                            allowedTypes={['savings', 'debit', 'cash']}
                        />
                    </div>

                    {needsExchangeRate && (
                        <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                            <label className="text-sm font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                                <ArrowLeftRight size={16} />
                                Tipo de Cambio ({goal.currency} → {destAccount.currency})
                            </label>
                            <Input
                                type="number"
                                step="0.0001"
                                placeholder="Ej: 3.85"
                                value={exchangeRate}
                                onChange={e => setExchangeRate(e.target.value)}
                                className="font-bold border-indigo-200 focus:border-indigo-500"
                                required
                            />
                            {amount && exchangeRate && (
                                <p className="text-xs text-right font-bold text-indigo-500">
                                    Recibirás ≈ {destAccount && getCurrencySymbol(destAccount.currency as CurrencyCode)} {(parseFloat(amount) * parseFloat(exchangeRate)).toLocaleString()}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex gap-3 pt-2">
                    <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        isLoading={loading}
                        className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-lg shadow-amber-500/20"
                    >
                        Confirmar Retiro
                    </Button>
                </div>
            </form>
        </Modal>
    )
}
