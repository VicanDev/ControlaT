import { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { PrivacyMask } from '../ui/PrivacyMask'
import type { Account } from '../../types'
import { useCurrency, getCurrencySymbol, type CurrencyCode } from '../../context/CurrencyContext'
import { todayLocal } from '../../utils/dateParser'
import { Smartphone, CreditCard, Banknote, ArrowRightLeft, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { useWorld } from '@/context/WorldContext'
import { cn } from '@/lib/utils'
import { useProfile } from '@/context/ProfileContext'
import { useAccountProfiles } from '@/hooks/useJointAccount'
import { useAccounts } from '@/hooks/useAccounts'

interface AccountTransferModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: (fromAccountId: string, toAccountId: string, amount: number, description: string, date: string, exchangeRate?: number) => Promise<void>
}

export const AccountTransferModal = ({ isOpen, onClose, onConfirm }: AccountTransferModalProps) => {
    const { mode } = useWorld()
    const { profile } = useProfile()
    const { data: teamProfiles } = useAccountProfiles(profile?.id)
    const { formatExplicit, rates } = useCurrency()
    const [amount, setAmount] = useState('')
    const [fromAccountId, setFromAccountId] = useState('')
    const [toAccountId, setToAccountId] = useState('')
    const [description, setDescription] = useState('')
    const [date, setDate] = useState(todayLocal())
    const { accounts: allAccounts, isLoading: loadingAccounts } = useAccounts(mode)
    const accounts = allAccounts.filter((acc: Account) => acc.type !== 'credit')
    const [loading, setLoading] = useState(false)
    const [manualExchangeRate, setManualExchangeRate] = useState<string>('')

    // Helper: Obtener nombre del propietario o si es compartida
    const getAccountLabel = (acc: Account) => {
        // SOLAMENTE si la cuenta es técnicamente compartida (mancomunada)
        if (acc.is_shared) return 'COMPARTIDA'
        
        // Si es personal, buscamos el nombre del dueño en los perfiles
        const owner = teamProfiles?.find(p => p.id === acc.user_id)
        if (owner) return owner.full_name?.split(' ')[0].toUpperCase()
        
        // Fallback al nombre del perfil logueado
        if (acc.user_id === profile?.id) return profile?.full_name?.split(' ')[0].toUpperCase() || 'MI CUENTA'
        
        return 'PERSONAL'
    }

    useEffect(() => {
        if (isOpen) {
            // Reset form
            setAmount('')
            setFromAccountId('')
            setToAccountId('')
            setDescription('')
            setDate(todayLocal())
            setManualExchangeRate('')
        }
    }, [isOpen])

    const getAccountIcon = (type: string) => {
        switch (type) {
            case 'credit': return <CreditCard size={18} />
            case 'debit': return <Smartphone size={18} />
            case 'savings': return <Smartphone size={18} />
            default: return <Banknote size={18} />
        }
    }

    const fromAccount = accounts.find((a: Account) => a.id === fromAccountId)
    const toAccount = accounts.find((a: Account) => a.id === toAccountId)

    // Validations
    const isSameAccount = fromAccountId && fromAccountId === toAccountId
    const insufficientBalance = fromAccount && parseFloat(amount) > (fromAccount.balance || 0)
    const isInvalidAmount = parseFloat(amount) <= 0 || isNaN(parseFloat(amount))

    const canSubmit = fromAccountId && toAccountId && !isSameAccount && !insufficientBalance && !isInvalidAmount

    // Currency conversion display
    const showConversion = fromAccount && toAccount && fromAccount.currency !== toAccount.currency && parseFloat(amount) > 0
    const effectiveExchangeRate = manualExchangeRate ? parseFloat(manualExchangeRate) : rates[toAccount?.currency as CurrencyCode] / rates[fromAccount?.currency as CurrencyCode]
    const convertedAmount = showConversion
        ? parseFloat(amount) * effectiveExchangeRate
        : 0

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!canSubmit || loading) return

        setLoading(true)
        try {
            const desc = description.trim() || `Traspaso: ${fromAccount?.name} → ${toAccount?.name}`
            await onConfirm(
                fromAccountId, 
                toAccountId, 
                parseFloat(amount), 
                desc, 
                date,
                showConversion ? effectiveExchangeRate : 1
            )
            toast.success('Transferencia realizada exitosamente')
            onClose()
        } catch (error) {
            console.error(error)
            toast.error('Error al realizar la transferencia')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={mode === 'joint' ? 'Realizar Transferencia' : 'Transferir entre Cuentas'}
        >
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* From Account */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                        Desde (Origen)
                    </label>
                    <div className="grid grid-cols-1 gap-2 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar pb-2">
                        {loadingAccounts ? (
                            <div className="h-20 flex items-center justify-center">
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                            </div>
                        ) : (
                            <>
                                {accounts
                                    .filter((a: Account) => a.world === 'joint' || a.is_shared || a.user_id === profile?.id)
                                    .map((acc: Account) => (
                                    <button
                                        key={acc.id}
                                        type="button"
                                        onClick={() => setFromAccountId(acc.id)}
                                        disabled={acc.id === toAccountId}
                                        className={cn(
                                            "flex items-center justify-between p-3 rounded-2xl border transition-all text-left",
                                            fromAccountId === acc.id
                                                ? (acc.world === 'joint' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' : 'border-blue-500 bg-blue-50 dark:bg-blue-900/20')
                                                : acc.id === toAccountId
                                                    ? 'border-gray-100 dark:border-slate-800 opacity-40 cursor-not-allowed shadow-inner bg-gray-50/50'
                                                    : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "p-2 bg-white dark:bg-slate-900 rounded-xl shadow-sm",
                                                acc.world === 'joint' ? "text-indigo-500" : "text-blue-500"
                                            )}>
                                                {getAccountIcon(acc.type)}
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">{acc.name}</p>
                                                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{getAccountLabel(acc)}</p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="text-xs font-black text-slate-800 dark:text-slate-200">
                                                <PrivacyMask>{formatExplicit(acc.balance, acc.currency as any)}</PrivacyMask>
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </>
                        )}
                    </div>
                </div>

                {/* Amount */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                        Monto a Transferir
                    </label>
                    <div className="relative">
                        <input
                            type="number"
                            step="any"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className={cn(
                                "flex h-12 w-full rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-lg font-bold text-slate-700 dark:text-slate-200 transition-all outline-none",
                                mode === 'joint' ? "focus:border-indigo-500" : "focus:border-blue-500"
                            )}
                            placeholder="0.00"
                            disabled={!fromAccountId}
                        />
                        {fromAccount && (
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                                {getCurrencySymbol(fromAccount.currency as CurrencyCode)}
                            </div>
                        )}
                    </div>
                    {insufficientBalance && (
                        <div className="flex items-center gap-2 text-xs text-red-500 px-1">
                            <AlertCircle size={12} />
                            <span>Saldo insuficiente</span>
                        </div>
                    )}
                </div>

                {/* To Account */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                        Hacia (Destino)
                    </label>
                    <div className="grid grid-cols-1 gap-2 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar pb-2">
                        {accounts.map((acc: Account) => (
                            <button
                                key={acc.id}
                                type="button"
                                onClick={() => setToAccountId(acc.id)}
                                disabled={acc.id === fromAccountId}
                                className={cn(
                                    "flex items-center justify-between p-3 rounded-2xl border transition-all text-left",
                                    toAccountId === acc.id
                                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                                        : acc.id === fromAccountId
                                            ? 'border-gray-100 dark:border-slate-800 opacity-40 cursor-not-allowed shadow-inner bg-gray-50/50'
                                            : 'border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                                )}
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white dark:bg-slate-900 rounded-xl shadow-sm text-emerald-500">
                                        {getAccountIcon(acc.type)}
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">{acc.name}</p>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{getAccountLabel(acc)}</p>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-xs font-black text-slate-800 dark:text-slate-200">
                                        <PrivacyMask>{formatExplicit(acc.balance, acc.currency as any)}</PrivacyMask>
                                    </p>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>


                {/* Currency Conversion Alert */}
                {showConversion && (
                    <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/10 dark:to-orange-900/5 border border-amber-200 dark:border-amber-800/30 rounded-2xl p-4 shadow-sm">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-start gap-3">
                                <ArrowRightLeft className="text-amber-600 dark:text-amber-400 mt-0.5" size={18} />
                                <div className="flex-1">
                                    <p className="text-xs font-black text-amber-900 dark:text-amber-100 mb-1 uppercase tracking-tighter">Conversión Multi-Divisa</p>
                                    <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                        {formatExplicit(parseFloat(amount) || 0, fromAccount!.currency as any)} <span className="opacity-50">→</span> {formatExplicit(convertedAmount, toAccount!.currency as any)}
                                    </p>
                                </div>
                            </div>
                            
                            <div className="space-y-1.5 pt-2 border-t border-amber-200/50 dark:border-amber-800/20">
                                <label className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest">
                                    Tasa de Cambio (Manual)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        step="any"
                                        placeholder={`Actual: ${effectiveExchangeRate.toFixed(4)}`}
                                        value={manualExchangeRate}
                                        onChange={(e) => setManualExchangeRate(e.target.value)}
                                        className="h-10 w-full rounded-xl border border-amber-200 dark:border-amber-800/40 bg-white/50 dark:bg-black/20 px-3 text-sm font-bold text-amber-900 dark:text-amber-100 outline-none focus:ring-2 focus:ring-amber-500/20"
                                    />
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-amber-500 uppercase">
                                        {toAccount?.currency} / {fromAccount?.currency}
                                    </div>
                                </div>
                                <p className="text-[10px] text-amber-600/70 italic">
                                    * Déjalo vacío para usar la tasa de mercado actual.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Same Account Warning */}
                {isSameAccount && (
                    <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30 rounded-2xl p-4">
                        <div className="flex items-center gap-3">
                            <AlertCircle className="text-red-600 dark:text-red-400" size={18} />
                            <p className="text-xs font-bold text-red-900 dark:text-red-100">
                                No puedes transferir a la misma cuenta
                              </p>
                        </div>
                    </div>
                )}

                {/* Description (Optional) */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                        Descripción (Opcional)
                    </label>
                    <input
                        type="text"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className={cn(
                            "flex h-10 w-full rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 transition-all outline-none",
                            mode === 'joint' ? "focus:border-indigo-500" : "focus:border-blue-500"
                        )}
                        placeholder="Ej: Retiro de cajero, Pago de tarjeta..."
                    />
                </div>

                {/* Date */}
                <div className="space-y-1.5 w-[89.4%]">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                        Fecha
                    </label>
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={cn(
                            "flex h-10 w-full rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 transition-all outline-none",
                            mode === 'joint' ? "focus:border-indigo-500" : "focus:border-blue-500"
                        )}
                    />
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-2xl">
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        isLoading={loading}
                        disabled={!canSubmit}
                        className={cn(
                            "flex-[1.5] rounded-2xl text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed",
                            mode === 'joint' ? "bg-indigo-600 hover:bg-indigo-700" : "bg-blue-600 hover:bg-blue-700"
                        )}
                    >
                        Transferir
                    </Button>
                </div>
            </form>
        </Modal>
    )
}
