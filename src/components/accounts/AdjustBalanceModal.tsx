import { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { PrivacyMask } from '../ui/PrivacyMask'
import { useAuth } from '../../context/AuthContext'
import type { Account } from '../../types'
import { useCurrency, getCurrencySymbol } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'
import { transactionService } from '../../services/transactions'
import { todayLocal } from '../../utils/dateParser'
import { roundToCent } from '../../utils/math'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'
import { Info, Scale, TrendingUp, TrendingDown, CheckCircle2 } from 'lucide-react'

interface AdjustBalanceModalProps {
    isOpen: boolean
    onClose: () => void
    account: Account | null
    onSuccess?: () => void
}

export function AdjustBalanceModal({ isOpen, onClose, account, onSuccess }: AdjustBalanceModalProps) {
    const { user } = useAuth()
    const { mode } = useWorld()
    const { formatExplicit } = useCurrency()
    const queryClient = useQueryClient()

    const [newBalanceStr, setNewBalanceStr] = useState('')
    const [loading, setLoading] = useState(false)

    const currentBalance = account?.balance ?? 0
    const currencyCode = (account?.currency || 'PEN') as any
    const currencySymbol = getCurrencySymbol(currencyCode)

    useEffect(() => {
        if (isOpen && account) {
            setNewBalanceStr(currentBalance.toString())
        }
    }, [isOpen, account, currentBalance])

    const parsedNewBalance = parseFloat(newBalanceStr)
    const isValidInput = !isNaN(parsedNewBalance)
    const difference = isValidInput ? roundToCent(parsedNewBalance - currentBalance) : 0
    const isIncrease = difference > 0.001
    const isDecrease = difference < -0.001
    const isUnchanged = Math.abs(difference) <= 0.001

    const handleConfirm = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!account || !user || !isValidInput) return

        if (isUnchanged) {
            toast('El saldo ya coincide exactamente con el valor actual.', { icon: 'ℹ️' })
            onClose()
            return
        }

        try {
            setLoading(true)
            const adjustAmount = roundToCent(Math.abs(difference))
            const adjustType = isIncrease ? 'income' : 'expense'

            await transactionService.addTransaction({
                account_id: account.id,
                amount: adjustAmount,
                type: adjustType,
                description: `Ajuste de saldo: ${account.name}`,
                date: todayLocal(),
                currency: currencyCode,
                exchange_rate: 1,
                user_id: user.id,
                category_id: null,
                world: account.world || mode
            })

            toast.success('¡Saldo ajustado exitosamente!')
            
            // Invalidar queries para actualizar balances en toda la app
            await queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })

            onSuccess?.()
            onClose()
        } catch (error) {
            console.error('Error al ajustar saldo:', error)
            toast.error('No se pudo ajustar el saldo de la cuenta')
        } finally {
            setLoading(false)
        }
    }

    if (!account) return null

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Ajustar Saldo • ${account.name}`}
            keyboardAware={true}
        >
            <form onSubmit={handleConfirm} className="space-y-5">
                {/* Banner Informativo Destacado */}
                <div className="p-3.5 rounded-2xl bg-primary-50/70 dark:bg-primary-950/30 border border-primary-100 dark:border-primary-900/40 text-primary-950 dark:text-primary-100 shadow-sm">
                    <div className="flex items-start gap-2.5">
                        <div className="p-1.5 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex-shrink-0 mt-0.5">
                            <Info size={18} />
                        </div>
                        <div className="space-y-1">
                            <h4 className="text-xs font-black uppercase tracking-wider text-primary-700 dark:text-primary-300">
                                ¿Para qué sirve el Ajuste de Saldo?
                            </h4>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                Si no registraste gastos o ingresos pasados y tu saldo en la app no coincide con el dinero real de tu banco, ingresa aquí cuánto dinero tienes hoy.
                            </p>
                            <p className="text-[11px] leading-relaxed text-primary-700/80 dark:text-primary-300/80 font-medium">
                                🔒 Crearemos un movimiento de calibración con <strong>fecha de hoy</strong> para que tu cuenta quede 100% exacta sin alterar tus reportes históricos pasados.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Comparativa Visual de Saldos */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Saldo Actual en la App (Solo lectura) */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">
                            Saldo Actual en App
                        </span>
                        <div className="text-lg font-black text-slate-800 dark:text-slate-200 font-mono">
                            <PrivacyMask>{formatExplicit(currentBalance, currencyCode)}</PrivacyMask>
                        </div>
                    </div>

                    {/* Nuevo Saldo Real (Input) */}
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border-2 border-primary-500/30 focus-within:border-primary-500 transition-colors shadow-sm">
                        <label className="text-[10px] font-black uppercase tracking-wider text-primary-600 dark:text-primary-400 block mb-1">
                            Nuevo Saldo Real en Banco *
                        </label>
                        <div className="relative flex items-center">
                            <span className="absolute left-0 text-sm font-bold text-slate-400">
                                {currencySymbol}
                            </span>
                            <input
                                type="number"
                                step="0.01"
                                required
                                autoFocus
                                value={newBalanceStr}
                                onChange={(e) => setNewBalanceStr(e.target.value)}
                                placeholder="0.00"
                                className="w-full pl-7 pr-1 bg-transparent text-lg font-black text-slate-900 dark:text-white font-mono focus:outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Indicador en Vivo de la Calibración */}
                {isValidInput && (
                    <div className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isIncrease
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                            : isDecrease
                            ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'
                            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                        <div className="flex items-center gap-2.5">
                            <div className={`p-2 rounded-lg ${
                                isIncrease
                                    ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                                    : isDecrease
                                    ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400'
                                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500'
                            }`}>
                                {isIncrease ? <TrendingUp size={16} /> : isDecrease ? <TrendingDown size={16} /> : <CheckCircle2 size={16} />}
                            </div>
                            <div>
                                <span className="text-xs font-bold block">
                                    {isIncrease
                                        ? 'Se registrará un Ingreso de Ajuste'
                                        : isDecrease
                                        ? 'Se registrará un Gasto de Ajuste'
                                        : 'El saldo no tiene cambios'}
                                </span>
                                <span className="text-[10px] opacity-80">
                                    {isIncrease
                                        ? 'Para compensar ingresos pasados no registrados'
                                        : isDecrease
                                        ? 'Para compensar gastos pasados no registrados'
                                        : 'El nuevo saldo es idéntico al actual'}
                                </span>
                            </div>
                        </div>
                        <div className="text-right font-mono font-black text-sm">
                            {isIncrease && `+${formatExplicit(difference, currencyCode)}`}
                            {isDecrease && `-${formatExplicit(Math.abs(difference), currencyCode)}`}
                            {isUnchanged && formatExplicit(0, currencyCode)}
                        </div>
                    </div>
                )}

                {/* Acciones */}
                <div className="flex items-center gap-3 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        disabled={loading}
                        className="flex-1 rounded-xl h-11 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 font-bold"
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        disabled={loading || !isValidInput || isUnchanged}
                        className="flex-1 rounded-xl h-11 bg-primary-600 hover:bg-primary-700 text-white font-bold shadow-lg shadow-primary-500/20 disabled:opacity-50 disabled:shadow-none"
                    >
                        <Scale size={16} className="mr-2" />
                        {loading ? 'Ajustando...' : 'Aplicar Ajuste'}
                    </Button>
                </div>
            </form>
        </Modal>
    )
}
