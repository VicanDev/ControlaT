import { useState, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { X, TrendingUp, Brain, Calendar, DollarSign, User, Sparkles, AlertCircle, CheckCircle2, Lock } from 'lucide-react'
import { debtService } from '../../services/debts'
import type { Debt } from '../../types/debt'
import type { Account } from '../../types'
import { useCurrency, getCurrencySymbol } from '../../context/CurrencyContext'
import { useUserCurrencies } from '../../hooks/useUserCurrencies'
import { useProfile } from '../../context/ProfileContext'
import { motion, AnimatePresence } from 'framer-motion'
import { AccountSelector } from '../accounts/AccountSelector'
import { todayLocal } from '../../utils/dateParser'
import { cn } from '@/lib/utils'
import { useAccounts } from '../../hooks/useAccounts'
import { validateSufficientBalance } from '../../utils/balanceValidation'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

import { useWorld } from '../../context/WorldContext'

interface SmartDebtFormProps {
    isOpen: boolean
    onClose: () => void
    onSuccess: (debt?: Debt) => void
    initialData?: Debt | null
}

export function SmartDebtForm({ isOpen, onClose, onSuccess, initialData }: SmartDebtFormProps) {
    const queryClient = useQueryClient()
    const { profile } = useProfile()
    const { rates } = useCurrency()
    const { mode } = useWorld()
    const userCurrencies = useUserCurrencies(initialData?.currency)
    // formatMoney was unused in suggest, using fixed to avoid unread warning

    const isEditing = !!initialData
    const paidAmount = initialData?.paid_amount || 0
    const hasPayments = isEditing && paidAmount > 0
    const remainingAmount = Math.max(0, (initialData?.total_amount || 0) - paidAmount)


    // Form state
    const [person, setPerson] = useState('')
    const [amount, setAmount] = useState('')
    const [type, setType] = useState<'payable' | 'receivable'>('receivable')
    const [dueDate, setDueDate] = useState('')
    const [notes, setNotes] = useState('')
    const [interestRate, setInterestRate] = useState('0')
    const [interestType, setInterestType] = useState<'none' | 'simple' | 'compound'>(initialData?.interest_type || 'none')
    const [autoCreateTransaction, setAutoCreateTransaction] = useState(true)
    const [purpose, setPurpose] = useState(initialData?.purpose || '')
    const [world, setWorld] = useState<'personal' | 'joint'>(initialData?.world || mode || 'personal')

    // Installments & Start Date
    const [startDate, setStartDate] = useState(initialData?.start_date || todayLocal())
    const [installmentCount, setInstallmentCount] = useState(initialData?.installment_count?.toString() || '1')
    const [installmentFrequency, setInstallmentFrequency] = useState(initialData?.installment_frequency || 'monthly')

    // Currency state
    const [currency, setCurrency] = useState(profile?.currency || 'PEN')
    const [accountId, setAccountId] = useState('')

    // Cuentas del usuario para validación de saldo disponible (estrictamente propias, activas y no crédito)
    const { accounts } = useAccounts()
    const allAccounts = useMemo(() => {
        const uniqueMap = new Map<string, Account>()
        for (const a of accounts) {
            if (a && a.is_active !== false && a.user_id === profile?.id && a.type !== 'credit') {
                uniqueMap.set(a.id, a)
            }
        }
        return Array.from(uniqueMap.values())
    }, [accounts, profile?.id])

    // Load initial data for editing
    useEffect(() => {
        if (initialData) {
            setPerson(initialData.person || '')
            setAmount(initialData.total_amount?.toString() || '')
            setType(initialData.type as 'payable' | 'receivable')
            setDueDate(initialData.due_date || '')
            setNotes(initialData.description || '')
            setInterestRate(initialData.interest_rate?.toString() || '0')
            setInterestType((initialData.interest_type as any) || 'none')
            setCurrency(initialData.currency as any)
            setPurpose(initialData.purpose || '')
            setAutoCreateTransaction(false) // Don't auto-create on edit
            setStartDate(initialData.start_date || todayLocal())
            setInstallmentCount(initialData.installment_count?.toString() || '1')
            setInstallmentFrequency(initialData.installment_frequency || 'monthly')
            setWorld(initialData.world || 'personal')
        } else {
            // Reset for new entry
            if (isOpen) {
                setInstallmentFrequency('monthly')
                setWorld(mode || 'personal')
            }
        }
    }, [initialData, isOpen, profile?.currency, mode])

    // Sync currency with profile (only for new entries)
    useEffect(() => {
        if (profile?.currency && isOpen && !initialData) {
            setCurrency(profile.currency as any)
        }
    }, [profile?.currency, isOpen, initialData])

    // Prevent background scroll and interaction when modal is open
    useEffect(() => {
        const body = document.body
        const scrollY = window.scrollY
        
        if (isOpen) {
            // Lock background hard for mobile
            body.style.position = 'fixed'
            body.style.top = `-${scrollY}px`
            body.style.width = '100%'
            body.style.overflow = 'hidden'
            body.parentElement!.style.overflow = 'hidden' // html
        } else {
            // Restore background
            const prevScrollY = body.style.top
            body.style.position = ''
            body.style.top = ''
            body.style.width = ''
            body.style.overflow = ''
            body.parentElement!.style.overflow = ''
            
            if (prevScrollY) {
                window.scrollTo(0, parseInt(prevScrollY || '0') * -1)
            }
        }
        
        return () => {
            const prevScrollY = body.style.top
            body.style.position = ''
            body.style.top = ''
            body.style.width = ''
            body.style.overflow = ''
            body.parentElement!.style.overflow = ''
            if (prevScrollY) {
                window.scrollTo(0, parseInt(prevScrollY || '0') * -1)
            }
        }
    }, [isOpen])

    // ML Suggestions state
    const [suggestions, setSuggestions] = useState<{
        suggestedAmount: number | null
        suggestedDueDate: Date
        trustScore: number
        amountReasoning: string
        dateReasoning: string
    } | null>(null)

    const [loadingSuggestions, setLoadingSuggestions] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)

    // Load suggestions when person changes
    useEffect(() => {
        if (person.length >= 2) {
            const timer = setTimeout(async () => {
                setLoadingSuggestions(true)
                try {
                    const sug = await debtService.getSmartSuggestions(person)
                    setSuggestions(sug)
                } catch (err) {
                    console.error(err)
                }
                setLoadingSuggestions(false)
            }, 500) // Debounce

            return () => clearTimeout(timer)
        } else {
            setSuggestions(null)
        }
    }, [person])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const numAmount = parseFloat(amount)
        if (isNaN(numAmount) || numAmount <= 0) {
            toast.error('Ingresa un monto válido mayor a 0')
            return
        }

        if (isEditing) {
            if (hasPayments && numAmount !== initialData.total_amount) {
                toast.error(`Esta deuda ya registra abonos por ${getCurrencySymbol(currency)} ${paidAmount.toFixed(2)}. El monto total no se puede modificar.`, { duration: 5000 })
                return
            }
        }

        // 🛡️ REGLA ESTRICTA DE CONTROLAT: Al prestar dinero desembolsando de una cuenta, validar saldo disponible
        if (!isEditing && type === 'receivable' && autoCreateTransaction && accountId) {
            const selectedAcc = allAccounts.find((a: Account) => a.id === accountId)
            if (selectedAcc) {
                const balanceVal = validateSufficientBalance({
                    account: selectedAcc,
                    amount: numAmount,
                    transactionCurrency: currency || selectedAcc.currency,
                    exchangeRate: 1
                })
                if (!balanceVal.isValid && balanceVal.errorMessage) {
                    toast.error(balanceVal.errorMessage, { duration: 6000 })
                    return
                }
            }
        }

        setIsSubmitting(true)

        const profileCurr = (profile?.currency || 'PEN') as import('../../context/CurrencyContext').CurrencyCode
        const targetRate = rates[currency] || 1
        const baseRate = rates[profileCurr] || 1
        const computedRate = currency === profileCurr ? 1 : (targetRate / baseRate)

        try {
            if (initialData) {
                await debtService.updateDebt(initialData.id, {
                    person,
                    amount: parseFloat(amount),
                    type,
                    due_date: dueDate || undefined,
                    notes: notes || undefined,
                    interest_rate: parseFloat(interestRate),
                    interest_type: interestType,
                    currency: currency,
                    exchange_rate: computedRate,
                    purpose,
                    account_id: accountId || undefined,
                    start_date: startDate,
                    installment_count: parseInt(installmentCount),
                    installment_frequency: installmentFrequency,
                    world
                })
                onSuccess()
            } else {
                const newDebt = await debtService.createDebt({
                    person,
                    amount: parseFloat(amount),
                    type,
                    due_date: dueDate || undefined,
                    notes: notes || undefined,
                    interest_rate: parseFloat(interestRate),
                    interest_type: interestType,
                    auto_create_transaction: autoCreateTransaction,
                    currency: currency,
                    exchange_rate: computedRate,
                    purpose,
                    account_id: autoCreateTransaction ? (accountId || undefined) : undefined,
                    start_date: startDate,
                    installment_count: parseInt(installmentCount) || 1,
                    installment_frequency: installmentFrequency,
                    world
                })
                queryClient.invalidateQueries({ queryKey: ['debts'] })
                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                onSuccess(newDebt)
            }

            handleClose()
        } catch (err: any) {
            console.error('Error creating debt:', err)
            const errorMessage = err?.message || err?.toString() || 'Error desconocido'
            alert(`Error al guardar la deuda: ${errorMessage}`)
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleClose = () => {
        setPerson('')
        setAmount('')
        setType('receivable')
        setDueDate('')
        setNotes('')
        setInterestRate('0')
        setInterestType('none')
        setAutoCreateTransaction(true)
        setPurpose('')
        setAccountId('')
        setStartDate(todayLocal())
        setInstallmentCount('1')
        setInstallmentFrequency('monthly')
        setWorld('personal')
        onClose()
    }

    const getTrustColor = (score: number) => {
        if (score >= 80) return 'from-emerald-500 to-green-600'
        if (score >= 60) return 'from-yellow-500 to-amber-600'
        return 'from-red-500 to-rose-600'
    }

    const getTrustLabel = (score: number) => {
        if (score >= 80) return 'Alta'
        if (score >= 60) return 'Media'
        return 'Baja'
    }

    const applySuggestions = () => {
        if (suggestions) {
            if (suggestions.suggestedAmount && !hasPayments) {
                setAmount(suggestions.suggestedAmount.toString())
            }
            if (suggestions.suggestedDueDate) {
                setDueDate(format(suggestions.suggestedDueDate, 'yyyy-MM-dd'))
            }
        }
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/60 backdrop-blur-md overflow-y-auto"
                    style={{ overscrollBehavior: 'contain' }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            handleClose()
                        }
                    }}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', duration: 0.5 }}
                        className="relative w-full max-w-2xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-slate-800 flex flex-col my-auto"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-primary-50 dark:bg-primary-950/50 rounded-2xl">
                                    <Brain className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                                        {initialData ? 'Editar Deuda / Préstamo' : 'Nueva Deuda / Préstamo'}
                                    </h2>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {initialData
                                            ? (hasPayments ? 'Registro activo con abonos' : 'Edición y corrección de datos')
                                            : 'Control de préstamos y deudas con predicciones ML'}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={handleClose}
                                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                            {/* Type Selection - Premium Pills */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                                        Tipo de Registro
                                    </label>
                                    {isEditing && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                            <Lock className="w-3 h-3 text-slate-400" />
                                            Inmutable en edición
                                        </span>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    {/* Botón Préstamo / Me deben */}
                                    <button
                                        type="button"
                                        disabled={isEditing}
                                        onClick={() => !isEditing && setType('receivable')}
                                        className={`relative p-4 rounded-2xl border-2 transition-all ${isEditing
                                            ? (type === 'receivable'
                                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 cursor-default'
                                                : 'border-gray-200 dark:border-slate-800 bg-gray-50/40 dark:bg-slate-800/20 opacity-30 grayscale cursor-not-allowed pointer-events-none select-none')
                                            : (type === 'receivable'
                                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                                                : 'border-gray-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/40 hover:border-emerald-300')
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-xl ${type === 'receivable' ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-slate-700'}`}>
                                                <TrendingUp className={`w-5 h-5 ${type === 'receivable' ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`} />
                                            </div>
                                            <div className="text-left">
                                                <p className="font-semibold text-sm text-gray-900 dark:text-white">
                                                    {(world === 'joint' || mode === 'joint') 
                                                        ? 'Nos deben' 
                                                        : (profile?.full_name ? `Le deben a ${profile.full_name.split(' ')[0]}` : 'Le deben a mí')}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                                    {(world === 'joint' || mode === 'joint') ? 'Préstamo mancomunado' : 'Préstamo a terceros'}
                                                </p>
                                            </div>
                                        </div>
                                        {type === 'receivable' && (
                                            <div className="absolute top-2 right-2">
                                                {isEditing ? (
                                                    <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800">
                                                        <Lock className="w-2.5 h-2.5" /> BLOQUEADO
                                                    </span>
                                                ) : (
                                                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                                )}
                                            </div>
                                        )}
                                    </button>

                                    {/* Botón Deuda / Yo debo */}
                                    <button
                                        type="button"
                                        disabled={isEditing}
                                        onClick={() => !isEditing && setType('payable')}
                                        className={`relative p-4 rounded-2xl border-2 transition-all ${isEditing
                                            ? (type === 'payable'
                                                ? 'border-red-500 bg-red-50 dark:bg-red-950/30 cursor-default'
                                                : 'border-gray-200 dark:border-slate-800 bg-gray-50/40 dark:bg-slate-800/20 opacity-30 grayscale cursor-not-allowed pointer-events-none select-none')
                                            : (type === 'payable'
                                                ? 'border-red-500 bg-red-50 dark:bg-red-950/30'
                                                : 'border-gray-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/40 hover:border-red-300')
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-xl ${type === 'payable' ? 'bg-red-500' : 'bg-gray-200 dark:bg-slate-700'}`}>
                                                <AlertCircle className={`w-5 h-5 ${type === 'payable' ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`} />
                                            </div>
                                            <div className="text-left">
                                                <p className="font-semibold text-sm text-gray-900 dark:text-white">
                                                    {(world === 'joint' || mode === 'joint') 
                                                        ? 'Debemos' 
                                                        : (profile?.full_name ? `${profile.full_name.split(' ')[0]} Debe` : 'Yo Debo')}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                                    {(world === 'joint' || mode === 'joint') ? 'Deuda mancomunada' : 'Deuda propia'}
                                                </p>
                                            </div>
                                        </div>
                                        {type === 'payable' && (
                                            <div className="absolute top-2 right-2">
                                                {isEditing ? (
                                                    <span className="flex items-center gap-0.5 text-[10px] font-bold text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-900/60 px-1.5 py-0.5 rounded border border-red-300 dark:border-red-800">
                                                        <Lock className="w-2.5 h-2.5" /> BLOQUEADO
                                                    </span>
                                                ) : (
                                                    <CheckCircle2 className="w-5 h-5 text-red-500" />
                                                )}
                                            </div>
                                        )}
                                    </button>
                                </div>
                                {isEditing && (
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1.5">
                                        <Lock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                        <span>El tipo de registro ({type === 'receivable' ? 'Préstamo a cobrar' : 'Deuda por pagar'}) no se puede alterar para no desbalancear el historial de pagos y cuentas asociadas.</span>
                                    </p>
                                )}
                            </div>

                            {/* Person Input with ML Badge */}
                            <div className="relative">
                                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                    <User className="inline w-4 h-4 mr-1" />
                                    Persona / Entidad
                                </label>
                                <input
                                    required
                                    value={person}
                                    onChange={(e) => setPerson(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:border-primary-500 dark:focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all outline-none"
                                    placeholder="ej: Juan, María, Banco..."
                                />

                                {/* ML Suggestions Badge */}
                                {loadingSuggestions && (
                                    <div className="absolute right-3 top-[42px]">
                                        <div className="flex items-center gap-2 text-xs text-primary-600 animate-pulse">
                                            <Brain className="w-4 h-4" />
                                            Analizando...
                                        </div>
                                    </div>
                                )}

                                {/* ML Recommendation Banner */}
                                {(suggestions?.suggestedAmount || suggestions?.suggestedDueDate) && !initialData && (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="p-3 bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 rounded-xl mt-3"
                                    >
                                        <div className="flex items-start gap-2">
                                            <Brain size={16} className="text-blue-600 mt-1 shrink-0" />
                                            <div className="text-xs text-blue-800 dark:text-blue-200">
                                                <p className="font-bold">Sugerencia Inteligente:</p>
                                                {suggestions?.suggestedAmount && <p>• {suggestions.amountReasoning}</p>}
                                                {suggestions?.suggestedDueDate && <p>• {suggestions.dateReasoning}</p>}
                                            </div>
                                        </div>
                                    </motion.div>
                                )}

                                {suggestions && !loadingSuggestions && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-3 p-4 rounded-xl bg-gradient-to-br from-primary-50 to-purple-50 dark:from-primary-900/20 dark:to-purple-900/20 border border-primary-200 dark:border-primary-800"
                                    >
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="flex items-center gap-2">
                                                <Sparkles className="w-5 h-5 text-primary-600" />
                                                <span className="font-semibold text-sm text-primary-900 dark:text-primary-100">
                                                    Análisis de {person}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={applySuggestions}
                                                className="text-xs font-medium text-primary-600 hover:text-primary-700 underline"
                                            >
                                                Aplicar todo
                                            </button>
                                        </div>

                                        {/* Trust Score Badge */}
                                        <div className="mb-2">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                                                    Trust Score
                                                </span>
                                                <span className="text-xs font-bold text-gray-900 dark:text-white">
                                                    {suggestions.trustScore}/100
                                                </span>
                                            </div>
                                            <div className="h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${suggestions.trustScore}%` }}
                                                    transition={{ duration: 0.8, ease: 'easeOut' }}
                                                    className={`h-full bg-gradient-to-r ${getTrustColor(suggestions.trustScore)}`}
                                                />
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">
                                                Confiabilidad: {getTrustLabel(suggestions.trustScore)}
                                            </p>
                                        </div>

                                        {/* Suggestions */}
                                        {suggestions.suggestedAmount && (
                                            <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                                                💰 {suggestions.amountReasoning}
                                            </div>
                                        )}
                                        <div className="text-xs text-gray-600 dark:text-gray-400">
                                            📅 {suggestions.dateReasoning}
                                        </div>
                                    </motion.div>
                                )}

                                {/* Fechas: Inicio y Vencimiento (Juntas en 1 fila) */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                                    <div className="space-y-2">
                                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                                            <Calendar className="inline w-4 h-4 mr-1 text-gray-400" />
                                            ¿Cuándo empezó? (Fecha inicio)
                                        </label>
                                        <input
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                            className="w-full px-4 py-3 bg-white dark:bg-slate-900 border-2 border-gray-200 dark:border-slate-700 rounded-xl focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all outline-none text-gray-900 dark:text-white dark:[color-scheme:dark]"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                                            <Calendar className="inline w-4 h-4 mr-1 text-gray-400" />
                                            Fecha de Vencimiento (Opcional)
                                        </label>
                                        <input
                                            type="date"
                                            value={dueDate}
                                            onChange={(e) => setDueDate(e.target.value)}
                                            className="w-full px-4 py-3 bg-white dark:bg-slate-900 border-2 border-gray-200 dark:border-slate-700 rounded-xl focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all outline-none text-gray-900 dark:text-white dark:[color-scheme:dark]"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Sincronización de Dinero en Cuentas */}
                            {isEditing ? (
                                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-gray-200 dark:border-slate-700">
                                    <div className="flex items-center gap-2">
                                        <DollarSign size={16} className="text-emerald-500" />
                                        <p className="font-bold text-sm text-gray-900 dark:text-white">
                                            Estado de Sincronización Contable
                                        </p>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        {initialData.linked_transaction_id
                                            ? '✓ Registro vinculado a tu historial. Si corriges datos, se mantendrán sincronizados tus balances.'
                                            : 'Este registro es un apunte administrativo sin transacción bancaria ligada.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-800/60 rounded-2xl border border-gray-200 dark:border-slate-700">
                                        <div className="flex-1 pr-3">
                                            <div className="flex items-center gap-2">
                                                <DollarSign size={16} className={autoCreateTransaction ? "text-emerald-500" : "text-gray-400"} />
                                                <p className="font-bold text-sm text-gray-900 dark:text-white">
                                                    {type === 'receivable'
                                                        ? '¿Descontar de mi cuenta hoy?'
                                                        : '¿Sumar dinero a mi cuenta hoy?'}
                                                </p>
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                {autoCreateTransaction
                                                    ? (type === 'receivable' 
                                                        ? '✓ Sí: El dinero salió hoy de mi cuenta o billetera y actualizará mi saldo.' 
                                                        : '✓ Sí: El dinero ingresó hoy a mi cuenta y actualizará mi saldo.')
                                                    : '✗ No: Solo guardar como recordatorio (no altera mis saldos actuales).'}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAutoCreateTransaction(!autoCreateTransaction)}
                                            className={`relative w-14 h-7 rounded-full transition-colors flex-shrink-0 ${autoCreateTransaction ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-slate-600'
                                                }`}
                                        >
                                            <motion.div
                                                layout
                                                className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                                                animate={{ left: autoCreateTransaction ? '30px' : '4px' }}
                                                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                            />
                                        </button>
                                    </div>

                                    {/* Account Selection - Only if auto-creating transaction */}
                                    {autoCreateTransaction && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            className="space-y-3 p-4 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200 dark:border-emerald-800/40"
                                        >
                                            <label className="block text-sm font-semibold text-gray-900 dark:text-white">
                                                {type === 'receivable'
                                                    ? '¿De qué cuenta salió el dinero?'
                                                    : '¿A qué cuenta o billetera entró el dinero?'}
                                            </label>
                                            <AccountSelector
                                                value={accountId}
                                                onChange={(newAccountId) => {
                                                    setAccountId(newAccountId)
                                                    const acc = allAccounts.find((a: Account) => a.id === newAccountId)
                                                    if (acc && acc.currency) {
                                                        setCurrency(acc.currency as any)
                                                    }
                                                }}
                                                scope="mine"
                                                allowedTypes={['cash', 'debit', 'savings']}
                                            />
                                            {!accountId && (
                                                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                                                    <AlertCircle size={12} />
                                                    Selecciona la cuenta para descontar o ingresar el dinero.
                                                </p>
                                            )}
                                        </motion.div>
                                    )}
                                </div>
                            )}

                            {/* Monto y Moneda */}
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                    <DollarSign className="inline w-4 h-4 mr-1" />
                                    Monto del Préstamo / Deuda
                                </label>
                                <div className="flex relative w-full">
                                    <select
                                        disabled={isEditing}
                                        value={currency}
                                        onChange={(e) => setCurrency(e.target.value as any)}
                                        className={cn(
                                            "w-24 px-3 py-3 rounded-l-xl border-2 border-r-0 border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 outline-none text-sm font-bold text-gray-900 dark:text-white transition-colors",
                                            isEditing ? "opacity-60 cursor-not-allowed bg-gray-100 dark:bg-slate-800" : "focus:border-primary-500 focus:z-10 cursor-pointer"
                                        )}
                                        title={isEditing ? "La moneda no se puede modificar en un registro existente" : undefined}
                                    >
                                        {userCurrencies.map(opt => (
                                            <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white">{opt.value}</option>
                                        ))}
                                    </select>
                                    <input
                                        required
                                        disabled={hasPayments}
                                        readOnly={hasPayments}
                                        type="number"
                                        inputMode="decimal"
                                        min={hasPayments ? initialData?.total_amount : "0.01"}
                                        step="0.01"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        onWheel={(e) => (e.target as HTMLInputElement).blur()}
                                        className={cn(
                                            "flex-1 w-full min-w-0 px-4 py-3 rounded-r-xl border-2 border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 transition-all outline-none font-mono font-medium",
                                            hasPayments ? "opacity-60 cursor-not-allowed bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400" : "focus:border-primary-500 focus:z-10 focus:ring-4 focus:ring-primary-500/10"
                                        )}
                                        placeholder="0.00"
                                    />
                                </div>

                                {hasPayments ? (
                                    <div className="mt-2.5 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl flex items-start gap-2.5">
                                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                                        <div className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                                            <span className="font-bold">Monto y moneda bloqueados:</span> Esta deuda ya tiene <strong>{getCurrencySymbol(currency)} {paidAmount.toFixed(2)}</strong> abonados (restan <strong>{getCurrencySymbol(currency)} {remainingAmount.toFixed(2)}</strong>). Para registrar pagos o devoluciones, utiliza el botón <strong>"Registrar Abono"</strong> en la lista de deudas.
                                        </div>
                                    </div>
                                ) : isEditing ? (
                                    <div className="mt-2.5 p-2.5 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40 rounded-xl flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300">
                                        <Lock className="w-3.5 h-3.5 shrink-0 text-blue-500" />
                                        <span>Moneda fijada en <strong>{currency}</strong>. Puedes corregir el monto total ya que aún no registra abonos.</span>
                                    </div>
                                ) : null}

                                {suggestions?.suggestedAmount && !amount && !hasPayments && (
                                    <button
                                        type="button"
                                        onClick={() => setAmount(suggestions.suggestedAmount!.toString())}
                                        className="mt-2 text-xs text-primary-600 hover:text-primary-700 font-medium"
                                    >
                                        Sugerido: {getCurrencySymbol(currency)} {suggestions.suggestedAmount.toFixed(2)}
                                    </button>
                                )}
                            </div>

                            {/* Plan de Cuotas & Intereses (2 columnas) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                                        <TrendingUp className="inline w-4 h-4 mr-1 text-gray-400" />
                                        Plan de Cuotas
                                    </label>
                                    <select
                                        value={installmentCount}
                                        onChange={(e) => setInstallmentCount(e.target.value)}
                                        className="w-full px-4 py-3 bg-white dark:bg-slate-900 border-2 border-gray-200 dark:border-slate-700 rounded-xl focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all outline-none text-gray-900 dark:text-white appearance-none cursor-pointer text-sm"
                                    >
                                        <option value="1">Pago único</option>
                                        <option value="2">2 Cuotas</option>
                                        <option value="3">3 Cuotas</option>
                                        <option value="6">6 Cuotas</option>
                                        <option value="12">12 Cuotas (1 año)</option>
                                        <option value="18">18 Cuotas</option>
                                        <option value="24">24 Cuotas (2 años)</option>
                                        <option value="36">36 Cuotas (3 años)</option>
                                        <option value="48">48 Cuotas (4 años)</option>
                                        <option value="60">60 Cuotas (5 años)</option>
                                    </select>
                                    {parseInt(installmentCount) > 1 && (
                                        <p className="text-[10px] text-emerald-600 font-bold px-1">
                                            Monto por cuota estim.: {getCurrencySymbol(currency as any)} {((parseFloat(amount) || 0) / parseInt(installmentCount)).toFixed(2)} /mes
                                        </p>
                                    )}
                                </div>

                                {/* Interest Section */}
                                <div className="space-y-2 border-2 border-gray-200 dark:border-slate-700 rounded-xl p-3 bg-gray-50/50 dark:bg-slate-800/30">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                            Interés (Opcional)
                                        </label>
                                        <div className="flex gap-1">
                                            {['none', 'simple', 'compound'].map((t) => (
                                                <button
                                                    key={t}
                                                    type="button"
                                                    onClick={() => setInterestType(t as any)}
                                                    className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${interestType === t
                                                        ? 'bg-primary-500 text-white'
                                                        : 'bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-slate-600'
                                                        }`}
                                                >
                                                    {t === 'none' ? 'Sin' : t === 'simple' ? 'Simple' : 'Compuesto'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {interestType !== 'none' && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                        >
                                            <input
                                                type="number"
                                                inputMode="decimal"
                                                min="0"
                                                max="100"
                                                step="0.1"
                                                value={interestRate}
                                                onChange={(e) => setInterestRate(e.target.value)}
                                                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                                                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 text-xs outline-none focus:border-primary-500"
                                                placeholder="Tasa anual %"
                                            />
                                        </motion.div>
                                    )}
                                </div>
                            </div>

                                {/* Notes */}
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                        Notas / Descripción de Transacción
                                        <span className="ml-2 text-[10px] font-normal text-gray-500 italic">
                                            (Se usará como nombre en tu historial financiero)
                                        </span>
                                    </label>
                                    <textarea
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        rows={2}
                                        className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all outline-none resize-none"
                                        placeholder="ej: Pago de laptop, transferencia a ahorros..."
                                    />
                                </div>

                                {/* Actions */}
                                <div className="flex gap-3 pt-4">
                                    <button
                                        type="button"
                                        onClick={handleClose}
                                        className="flex-1 px-6 py-3 rounded-xl font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting || (autoCreateTransaction && !accountId && !isEditing)}
                                        className={cn(
                                            "flex-1 px-6 py-3 rounded-xl font-black text-[11px] uppercase tracking-widest text-white transition-all shadow-lg",
                                            world === 'joint' 
                                                ? "bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 shadow-indigo-500/30"
                                                : "bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 shadow-primary-500/30"
                                        )}
                                    >
                                        {isSubmitting ? 'GUARDANDO...' : initialData ? 'ACTUALIZAR' : 'CREAR REGISTRO'}
                                    </button>
                                </div>
                            </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}
