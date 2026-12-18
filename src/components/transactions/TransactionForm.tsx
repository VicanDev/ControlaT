import { useState, useEffect, useRef, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar, Plus, Sparkles, Edit2, X, Lock as LockIcon, Info } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getCurrencySymbol } from '../../context/CurrencyContext'
import { transactionService } from '../../services/transactions'
import { analyticsService } from '../../services/analytics'
import { ANALYTICS_EVENTS } from '../../constants/analyticsEvents'
import { eventService } from '../../services/events'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

import { useAutoCategory } from '../../hooks/useAutoCategory'
import { AnomalyAlert } from './AnomalyAlert'
import type { Category, TransactionType, CurrencyCode, Account } from '../../types'
import { AccountSelector } from '../accounts/AccountSelector'
import type { Event as EventType } from '../../types/events'
import toast from 'react-hot-toast'
import { useProfile } from '../../context/ProfileContext'
import { useGamification } from '../../features/gamification/context/GamificationContext'
import { useAccounts } from '../../hooks/useAccounts'
import { suppressNextRealtimeRefresh } from '../../hooks/useTransactionsRealtime'
import { useCategories } from '../../hooks/useCategories'
import { getCategoryEmoji } from '../../utils/categoryIcon'

import { playSound } from '../../utils/soundUtils'
import { todayLocal } from '../../utils/dateParser'
import { isTransactionDateMutable, transactionMutationWindowHint, transactionCreationWindowHint, getOldestMutableTransactionDateStr } from '@/utils/transactionMutationWindow'
import { isDefaultCategoryName, DEFAULT_CATEGORY_NAME_ERROR, deduplicateAndStandardizeCategories } from '../../constants/defaultCategories'
import { useWorld } from '@/context/WorldContext'
import { checkTransactionFingerprint, clearTransactionFingerprint } from '@/utils/transactionFingerprint'
import { validateSufficientBalance } from '../../utils/balanceValidation'

interface TransactionFormProps {
    onSuccess: () => void
    onCancel: () => void
    // App Shortcut props: pre-set the type
    defaultType?: 'expense' | 'income'
    /** P1: Modo primera transacción: formulario simplificado, menos campos */
    firstRun?: boolean
    initialData?: {
        id: string
        description: string
        amount: number
        date: string
        type: TransactionType
        category_id: string | null
        currency: CurrencyCode
        exchange_rate: number
        event_id?: string | null
        account_id?: string | null
        payment_method?: 'cash' | 'card'
        document_type?: 'boleta' | 'factura' | 'recibo' | 'none'
        document_number?: string
        ruc?: string
        is_declared?: boolean
        fiscal_social_reason?: string
        fiscal_emission_date?: string
        installment_count?: number
        world?: 'personal' | 'joint'
    }
}

// ═══════════════════════════════════════════════════════════════
// GLOBAL SUBMIT LOCK — Layer-3 anti-duplicate guard
// This module-level flag survives React re-renders and closes
// the last possible race window between two concurrent submits.
// It is reset in the finally block of every submit handler.
// ═══════════════════════════════════════════════════════════════
let _globalFormSubmitLock = false

export function TransactionForm({ onSuccess, onCancel, initialData, defaultType, firstRun }: TransactionFormProps) {
    const { user } = useAuth()
    const { profile, isPremium } = useProfile()
    const { checkMission } = useGamification() // Load Gamification triggers
    const queryClient = useQueryClient()
    const { mode } = useWorld()

    // --- LEGACY PROTECTION LOGIC ---
    // A record is legacy if it was created in a different 'world' than the active one.
    const isLegacy = Boolean(initialData?.id && initialData?.world && initialData.world !== mode)
    const editLocked = Boolean(initialData?.id && !isTransactionDateMutable(initialData.date)) || isLegacy
    const [loading, setLoading] = useState(false)
    const isSubmittingRef = useRef(false)
    const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())

    // Initialize state with initialData if present
    const [description, setDescription] = useState(initialData?.description || '')
    const [amount, setAmount] = useState(initialData?.amount?.toString() || '')

    // Moneda Base del usuario (desde el perfil)
    const baseCurrency = (profile?.currency as CurrencyCode) || 'PEN'

    // Transaction currency: the currency the user is entering the amount in (moneda del gasto/ingreso)
    const [inputCurrency, setInputCurrency] = useState<CurrencyCode>(initialData?.currency || baseCurrency)

    const [inputExchangeRate, setInputExchangeRate] = useState(
        (initialData?.exchange_rate != null && initialData.exchange_rate !== 1)
            ? initialData.exchange_rate.toString()
            : ''
    )

    const [date, setDate] = useState(initialData?.date || todayLocal())
    // Use defaultType from App Shortcut if provided, otherwise fall back to initialData or 'expense'
    const [type, setType] = useState<TransactionType>(initialData?.type || defaultType || 'expense')
    const [categoryId, setCategoryId] = useState<string>(initialData?.category_id || '')
    const [eventId, setEventId] = useState<string>(initialData?.event_id || '')
    const [accountId, setAccountId] = useState<string>(initialData?.account_id || '')
    const [documentType, setDocumentType] = useState<'boleta' | 'factura' | 'recibo' | 'none'>(initialData?.document_type || 'none')
    const [documentNumber, setDocumentNumber] = useState(initialData?.document_number || '')
    const [ruc, setRuc] = useState(initialData?.ruc || '')
    const [socialReason, setSocialReason] = useState(initialData?.fiscal_social_reason || '')
    const [emissionDate, setEmissionDate] = useState(initialData?.fiscal_emission_date || '')
    const [installments, setInstallments] = useState<number>(initialData?.installment_count || 1)

    // Global Sourced Data (Sincronización Estilo Banco)
    const { accounts: allAccountsRaw } = useAccounts()
    const accounts = useMemo(() => {
        const uniqueMap = new Map<string, Account>()
        for (const acc of allAccountsRaw) {
            if (!acc || acc.is_active === false) continue
            if (!uniqueMap.has(acc.id)) {
                uniqueMap.set(acc.id, acc)
            }
        }
        const list = Array.from(uniqueMap.values())
        if (mode === 'personal' && user) {
            return list.filter(a => a.user_id === user.id)
        }
        return list
    }, [allAccountsRaw, mode, user])
    const { data: categories = [] } = useCategories(user?.id)

    // Category Editing State
    const [recentRucs, setRecentRucs] = useState<string[]>([])
    const [isEditingCategories, setIsEditingCategories] = useState(false)

    // Continuous Entry State
    const [keepOpen, setKeepOpen] = useState(false)

    // Category Creation Modal State
    const [showCategoryModal, setShowCategoryModal] = useState(false)
    const [newCategoryName, setNewCategoryName] = useState('')
    const [newCategoryIcon, setNewCategoryIcon] = useState('🔖')

    const [events, setEvents] = useState<EventType[]>([])

    // UX: Removido el modo voz para web
    const [showDetails, setShowDetails] = useState<boolean>(() => {
        if (!initialData) return false
        const hasInstallments = (initialData.installment_count ?? 1) > 1
        const hasDocument = initialData.document_type && initialData.document_type !== 'none'
        const hasEvent = !!initialData.event_id
        return hasInstallments || hasDocument || hasEvent
    })

    // Account currency: from selected account. When !== inputCurrency, user must enter exchange rate.
    const selectedAccount = accounts.find((a: Account) => a.id === accountId)
    const accountCurrency: CurrencyCode = selectedAccount?.currency || baseCurrency

    // Dynamic Currencies: Moneda Base siempre primero, seguida de las monedas de todas las cuentas creadas
    const availableCurrencies = useMemo(() => {
        const fromAccounts = accounts.map((a: Account) => a.currency).filter(Boolean) as CurrencyCode[]
        const list = Array.from(new Set([baseCurrency, ...fromAccounts]))
        if (initialData?.currency && !list.includes(initialData.currency)) {
            list.push(initialData.currency)
        }
        return list
    }, [accounts, baseCurrency, initialData?.currency])

    // Only run auto-category if NOT editing
    const suggestedCategoryId = useAutoCategory(description)

    useEffect(() => {
        if (!initialData && suggestedCategoryId) {
            setCategoryId(suggestedCategoryId)
        }
    }, [suggestedCategoryId, initialData])

    // ⚡ Secondary Form Data (Events and RUCs)
    useEffect(() => {
        if (!user) return
        const loadSecondaryData = async () => {
            const [eventsData, rucsData] = await Promise.all([
                eventService.getEvents().catch(() => []),
                transactionService.getRecentRucs().catch(() => []),
            ])
            setEvents(eventsData.filter((e: any) => e.status === 'active'))
            setRecentRucs(rucsData)
        }
        loadSecondaryData()
    }, [user?.id])

    // Auto-select account (only for new transactions or if selected account is no longer valid)
    useEffect(() => {
        const isCurrentValid = accountId && accounts.some((a: Account) => a.id === accountId)
        if (!initialData?.id && (!accountId || !isCurrentValid) && accounts.length > 0) {
            // We ALWAYS want to default to the CURRENT user's account for new records
            const myAccounts = accounts.filter((a: Account) => a.user_id === user?.id)
            const targetPool = myAccounts.length > 0 ? myAccounts : accounts
            const preferred = targetPool.find((a: Account) => a.is_default && a.currency === baseCurrency)
                || targetPool.find((a: Account) => a.currency === baseCurrency)
                || targetPool.find((a: Account) => a.is_default)
                || targetPool.find((a: Account) => a.name === 'Billetera Principal')
                || targetPool[0]

            if (preferred) {
                setAccountId(preferred.id)
                if (!targetPool.some((a: Account) => a.currency === baseCurrency) && preferred.currency) {
                    setInputCurrency(preferred.currency as CurrencyCode)
                }
            }
        } else if (accountId && !isCurrentValid && accounts.length === 0) {
            setAccountId('')
        }
    }, [accounts, user?.id, initialData, accountId, baseCurrency])

    /**
     * Deduplica categorías por (name, type): evita que se repitan en el selector
     * cuando hay categorías de familia + globales o duplicados en BD.
     * Estandariza los iconos y nombres oficiales canónicos.
     */
    const getDeduplicatedCategoriesByType = (categoryType: 'income' | 'expense'): Category[] => {
        return deduplicateAndStandardizeCategories(categories, user?.id)
            .filter(c => c.type === categoryType)
    }

    // P1 firstRun: auto-seleccionar la única cuenta (Efectivo) recién creada en onboarding
    useEffect(() => {
        if (!firstRun || accounts.length !== 1 || accountId) return
        setAccountId(accounts[0].id)
    }, [firstRun, accounts, accountId])


    const handleCreateCategory = async (name: string, icon: string) => {
        if (!user) return
        if (isDefaultCategoryName(name)) {
            toast.error(DEFAULT_CATEGORY_NAME_ERROR)
            return
        }
        try {
            const newCat = await transactionService.createCategory({
                name,
                type,
                icon: icon || '🔖',
                user_id: user.id
            })
            queryClient.invalidateQueries({ queryKey: ['categories', user.id] })
            setCategoryId(newCat.id)
            toast.success('Categoría creada')
            setShowCategoryModal(false)
            setNewCategoryName('')
            setNewCategoryIcon('🔖')
            checkMission('CREATE_CATEGORY') // Gamification Trigger
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear categoría')
        }
    }

    const handleDeleteCategory = async (id: string, name: string) => {
        if (!confirm(`¿Estás seguro de eliminar la categoría "${name}"?`)) return

        try {
            await transactionService.deleteCategory(id)
            queryClient.invalidateQueries({ queryKey: ['categories', user?.id] })
            if (categoryId === id) setCategoryId('')
            toast.success('Categoría eliminada')
            playSound('pop')
        } catch (error) {
            console.error(error)
            toast.error('No se pudo eliminar (¿Tiene transacciones?)')
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!user || loading || isSubmittingRef.current || _globalFormSubmitLock) return

        const toastId = 'transaction-save'

        if (editLocked) {
            toast.error(transactionMutationWindowHint(), { id: toastId })
            return
        }

        if (!isTransactionDateMutable(date)) {
            toast.error(transactionCreationWindowHint(), { id: toastId, duration: 6000 })
            return
        }

        isSubmittingRef.current = true
        _globalFormSubmitLock = true
        setLoading(true)

        // Validate Account
        if (!accountId) {
            toast.error('Selecciona una cuenta', { id: toastId })
            setLoading(false)
            isSubmittingRef.current = false
            _globalFormSubmitLock = false
            return
        }

        // 🛡️ REGLA ESTRICTA DE CONTROLAT: Validar saldo disponible para gastos
        if (type === 'expense' && selectedAccount) {
            const numAmount = parseFloat(amount)
            const rate = inputCurrency === accountCurrency ? 1 : (parseFloat(inputExchangeRate) || 1)
            const balanceVal = validateSufficientBalance({
                account: selectedAccount,
                amount: numAmount,
                transactionCurrency: inputCurrency,
                exchangeRate: rate
            })

            if (!balanceVal.isValid && balanceVal.errorMessage) {
                toast.error(balanceVal.errorMessage, { id: toastId, duration: 6000 })
                setLoading(false)
                isSubmittingRef.current = false
                _globalFormSubmitLock = false
                return
            }
        }

        // Fallback inteligente de descripción si el usuario no la escribió
        const resolvedCategory = categories.find((c: Category) => c.id === categoryId)
        const finalDescription = description.trim()
            || resolvedCategory?.name
            || (type === 'income' ? 'Ingreso' : 'Gasto')

        const payload = {
            id: initialData?.id || idempotencyKey,
            description: finalDescription,
            amount: parseFloat(amount),
            date,
            type,
            category_id: categoryId || null,
            event_id: eventId || null,
            user_id: user.id,
            currency: inputCurrency,
            exchange_rate: inputCurrency === accountCurrency ? 1 : (parseFloat(inputExchangeRate) || 0),
            account_id: accountId,
            document_type: documentType,
            document_number: documentNumber,
            ruc: ruc,
            fiscal_social_reason: socialReason,
            fiscal_emission_date: emissionDate || undefined,
            is_declared: false,
            installment_count: installments,
            world: mode  // ⛅ Mundo activo (personal | joint)
        }

        // When paying in a different currency than the account, user must enter exchange rate (1 unit of transaction = X units of account)
        if (inputCurrency !== accountCurrency) {
            const rate = parseFloat(inputExchangeRate)
            if (!rate || rate <= 0) {
                toast.error('Ingresa la tasa de cambio que te cobraron (ej: 3.75 si 1 USD = 3.75 PEN)', { id: toastId })
                setLoading(false)
                isSubmittingRef.current = false
                _globalFormSubmitLock = false
                return
            }
            payload.exchange_rate = rate
        }

        // ─────────────────────────────────────────────────────────────
        // CAPA 4: Client-side debounce guard (anti doble-tap)
        // Bloquea en el cliente para evitar dobles clics accidentales (2s).
        // ─────────────────────────────────────────────────────────────
        if (!initialData?.id) {
            const fpOk = checkTransactionFingerprint({
                user_id: user.id,
                amount: parseFloat(amount),
                description: finalDescription,
                account_id: accountId,
                type,
            })
            if (!fpOk) {
                toast.error('⚠️ Procesando transacción. Espera un momento...', { id: toastId, duration: 2500 })
                setLoading(false)
                isSubmittingRef.current = false
                _globalFormSubmitLock = false
                return
            }
        }

        try {
            const isFromPending = !!(initialData as any)?._isFromPending
            const pendingId = (initialData as any)?._pendingId

            if (initialData?.id && !isFromPending) {
                await transactionService.updateTransaction(initialData.id, payload)
                toast.success('Transacción actualizada', { id: toastId })
                checkMission('EDIT_TRANSACTION') // Gamification Trigger
                playSound('success')
            } else {
                suppressNextRealtimeRefresh()
                await transactionService.addTransaction(payload)
                
                // Si proviene de la Bandeja Inteligente, limpiar el registro pendiente
                if (pendingId) {
                    try {
                        const { supabase } = await import('../../services/supabase')
                        await supabase.from('pending_transactions').delete().eq('id', pendingId)
                        queryClient.invalidateQueries({ queryKey: ['pending_transactions'] })
                    } catch (err) {
                        console.error('Error removing pending transaction after save:', err)
                    }
                }

                toast.success('¡Transacción guardada!', { id: toastId })
                analyticsService.trackEvent(ANALYTICS_EVENTS.TRANSACTION_CREATED, { type, currency: inputCurrency, has_category: !!categoryId })
                // activation_first_transaction: trigger en DB al insertar la primera transacción del usuario
                checkMission('ADD_EXPENSE')

                // Day 5: Love Expense
                if (description.includes('❤️') || (categoryId && categories.find(c => c.id === categoryId)?.name.includes('❤️'))) {
                    checkMission('ADD_EXPENSE_LOVE')
                }

                // Regenerate idempotency key for the next possible transaction (if keepOpen is true)
                setIdempotencyKey(crypto.randomUUID())

                // Day 8: Futurista (Future Movement in Event)
                // Using T00:00:00 to ensure comparison is based on local day
                const selectedDate = new Date(date + 'T00:00:00');
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (selectedDate > today && eventId) {
                    checkMission('CREATE_FUTURE_INCOME')
                }

                // Specific Check for Day 4 (Debt)
                if (payload.category_id && categories.find(c => c.id === payload.category_id)?.name.toLowerCase().includes('deuda')) {
                    checkMission('CREATE_DEBT')
                }

                playSound('success')
            }

            await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] }) // Fix: Refresh Dashboard Net Worth
            await queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            
            if (keepOpen && !initialData) {
                // Reset only specific fields to allow rapid continuous entry
                setAmount('')
                setDescription('')
                setDocumentNumber('')
                setRuc('')
                setSocialReason('')
                // Clear fingerprint so subsequent manual entry is immediately permitted
                clearTransactionFingerprint({
                    user_id: user.id,
                    amount: parseFloat(amount),
                    description: finalDescription,
                    account_id: accountId,
                    type,
                })
                // Note: We deliberately DO NOT call onSuccess() so the modal stays open.
                // We also keep date, accountId, type, currency, and categoryId to speed up the next entry.
            } else {
                onSuccess()
            }
        } catch (error: any) {
            console.error(error)
            // Libera el fingerprint para permitir reintento si fue un error de red
            clearTransactionFingerprint({
                user_id: user.id,
                amount: parseFloat(amount),
                description: finalDescription,
                account_id: accountId,
                type,
            })
            toast.error(error.message || 'Error al guardar la transacción', { id: toastId })
        } finally {
            setLoading(false)
            // CAPA 3: Mutex — tiempo ampliado para absorber cola de eventos acumulados
            // (doble tap, Enter múltiple, retry automático del OS)
            setTimeout(() => {
                isSubmittingRef.current = false
                _globalFormSubmitLock = false
            }, 1500)
        }
    }

    return (
        <div className="h-full flex flex-col relative px-4 overflow-y-auto custom-scrollbar pb-6 bg-slate-50 dark:bg-slate-950 min-h-0">

            {/* LEGACY WARNING BANNER */}
            {isLegacy && (
                <div className="mb-4 bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3 shadow-sm">
                    <div className="text-2xl mt-0.5">📂</div>
                    <div>
                        <p className="text-sm font-black text-amber-700 dark:text-amber-400 uppercase tracking-tight">Registro de Legado</p>
                        <p className="text-xs font-medium text-amber-600/80 dark:text-amber-400/80 mt-0.5 leading-snug">
                            Este gasto pertenece a tu historial {initialData?.world === 'personal' ? 'personal' : 'mancomunado'}. Por seguridad y para evitar desbalances, es de solo lectura.
                        </p>
                    </div>
                </div>
            )}

            {/* JOINT MODE WARNING BANNER */}
            {mode === 'joint' && !firstRun && !isLegacy && (
                <div className="mb-4 bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-200 dark:border-indigo-800 rounded-2xl p-3 flex items-start gap-3 shadow-sm">
                    <div className="text-2xl mt-0.5 animate-bounce">🏠</div>
                    <div>
                        <p className="text-sm font-black text-indigo-700 dark:text-indigo-400 uppercase tracking-tight">Mundo Familiar</p>
                        <p className="text-xs font-medium text-indigo-600/80 dark:text-indigo-400/80 mt-0.5 leading-snug">
                            Este registro será visible para ambos. Verifica que la cuenta seleccionada sea la correcta.
                        </p>
                    </div>
                </div>
            )}


        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 max-w-5xl mx-auto w-full">
            {editLocked && (
                <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100 shadow-sm">
                    {transactionMutationWindowHint()}
                </div>
            )}

            {/* TYPE TOGGLE */}
            <div className="flex bg-slate-200/60 dark:bg-slate-800/60 p-1.5 rounded-full mb-8 max-w-[280px] mx-auto w-full shadow-inner border border-white/20 dark:border-white/5">
                <button
                    type="button"
                    onClick={() => setType('expense')}
                    className={`flex-1 py-2.5 rounded-full text-[11px] font-black tracking-widest transition-all duration-300 flex items-center justify-center gap-2 ${type === 'expense' ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-lg scale-105' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                >
                    GASTO
                </button>
                <button
                    type="button"
                    onClick={() => setType('income')}
                    className={`flex-1 py-2.5 rounded-full text-[11px] font-black tracking-widest transition-all duration-300 flex items-center justify-center gap-2 ${type === 'income' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-lg scale-105' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                >
                    INGRESO
                </button>
            </div>

            {/* HERO AMOUNT */}
            <div className="flex flex-col items-center justify-center mb-10 relative">
                <div className="flex items-center justify-center gap-2">
                    <select
                        value={inputCurrency}
                        onChange={(e) => {
                            const newCurr = e.target.value as CurrencyCode
                            setInputCurrency(newCurr)
                            const myAccounts = accounts.filter((a: Account) => a.user_id === user?.id)
                            const matchingAcc = myAccounts.find((a: Account) => a.is_default && a.currency === newCurr)
                                || myAccounts.find((a: Account) => a.currency === newCurr)
                            if (matchingAcc) {
                                setAccountId(matchingAcc.id)
                            }
                        }}
                        className="text-xl sm:text-2xl font-black bg-slate-200 dark:bg-slate-800 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer focus:ring-2 focus:ring-emerald-500 outline-none hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors py-2 px-3 shadow-inner"
                    >
                        {availableCurrencies.map(code => (
                            <option key={code} value={code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">{code}</option>
                        ))}
                    </select>
                    <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className={`text-6xl sm:text-7xl font-black w-[200px] sm:w-[300px] text-center bg-transparent border-0 focus:ring-0 p-0 placeholder-slate-300 dark:placeholder-slate-700/50 transition-colors ${type === 'expense' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}
                        required
                    />
                </div>
                
                {inputCurrency !== accountCurrency && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-4 rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 px-4 py-2 flex flex-wrap items-center justify-center gap-3 backdrop-blur-md"
                    >
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Tasa: 1 {inputCurrency} =</span>
                            <input
                                type="number"
                                step="0.001"
                                value={inputExchangeRate}
                                onChange={(e) => setInputExchangeRate(e.target.value)}
                                placeholder="3.75"
                                className="w-20 py-1 px-2 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-800 text-xs font-bold text-indigo-700 dark:text-indigo-300 text-center focus:ring-2 focus:ring-indigo-500"
                            />
                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">{accountCurrency}</span>
                        </div>
                        <div className="w-1 h-1 rounded-full bg-indigo-300 dark:bg-indigo-700 hidden sm:block"></div>
                        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                            Equivale a <span className="text-slate-800 dark:text-slate-200">{getCurrencySymbol(accountCurrency)} {(parseFloat(amount || '0') * (parseFloat(inputExchangeRate) || 0)).toFixed(2)}</span>
                        </p>
                    </motion.div>
                )}
            </div>

            <div className="md:grid md:grid-cols-2 md:gap-8 items-start">
                {/* LEFT COLUMN: Main Details */}
                <div className="space-y-3.5">
                    {/* Description */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-1">
                            {firstRun ? (type === 'income' ? '¿De dónde viene?' : '¿En qué gastaste?') : (type === 'income' ? '¿De dónde proviene este ingreso?' : '¿En qué has gastado?')}
                        </label>
                        <div className="relative group">
                            <Input
                                placeholder={firstRun ? (type === 'income' ? 'Ej: Sueldo, venta...' : 'Ej: Almuerzo, café...') : (type === 'income' ? 'Ej: Sueldo, Venta, Dividendos...' : 'Ej: Almuerzo, Netflix, Gasolina...')}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className="h-12 border-0 bg-slate-100 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 text-sm font-bold rounded-2xl px-4 focus:bg-white dark:focus:bg-slate-800 shadow-inner focus:shadow-md transition-all placeholder-slate-400/70"
                            />
                            <Sparkles className="absolute right-4 top-1/2 -translate-y-1/2 text-amber-500 dark:text-amber-400 opacity-40 group-focus-within:opacity-100 group-focus-within:text-blue-500 transition-all pointer-events-none" size={18} />
                        </div>
                    </div>

                    {/* Account Selector (Stacked) */}
                    <div>
                        <AccountSelector
                            value={accountId}
                            onChange={setAccountId}
                            scope={mode === 'joint' ? 'mine_or_shared' : 'mine'}
                        />
                    </div>

                    {/* Date (Stacked) */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-1">Fecha</label>
                        <div className="relative">
                            <input
                                type="date"
                                value={date}
                                min={getOldestMutableTransactionDateStr()}
                                onChange={(e) => setDate(e.target.value)}
                                className="w-full h-11 rounded-2xl border-0 bg-slate-100 dark:bg-slate-800/60 px-4 text-xs font-bold text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 shadow-inner focus:shadow-md transition-all"
                                required
                            />
                            <Calendar size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none opacity-50" />
                        </div>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 px-1 leading-tight flex items-center gap-1.5 pt-0.5">
                            <Info size={12} className="text-amber-500 shrink-0" />
                            <span>Ventana contable: últimos 45 días. Para calibrar tu saldo, usa <strong>Ajustar Saldo</strong> en Cuentas.</span>
                        </p>
                    </div>
                </div>

                {/* RIGHT COLUMN: Categories */}
                <div className="space-y-1.5 mt-6 md:mt-0">
                    <div className="flex justify-between items-center px-1 mb-1.5">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                            Categoría
                        </label>
                        <div className="flex items-center gap-2">
                            {categoryId && categoryId === suggestedCategoryId && !initialData && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 uppercase tracking-wider">
                                    <Sparkles size={10} /> IA
                                </span>
                            )}
                            <button
                                type="button"
                                onClick={() => setIsEditingCategories(!isEditingCategories)}
                                className={`p-1.5 rounded-full transition-all ${isEditingCategories ? 'bg-rose-500 text-white shadow-md' : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200'}`}
                                title={isEditingCategories ? 'Dejar de editar' : 'Editar categorías'}
                            >
                                <Edit2 size={12} />
                            </button>
                        </div>
                    </div>
                    
                    <div className="bg-slate-100/50 dark:bg-slate-800/30 p-4 rounded-[2rem] border border-slate-200/50 dark:border-slate-700/50 shadow-inner">
                        <div className="grid grid-cols-4 sm:grid-cols-4 gap-2.5 max-h-[200px] overflow-y-auto custom-scrollbar pr-1 pb-1">
                            <AnimatePresence mode="popLayout">
                                {getDeduplicatedCategoriesByType(type).map(category => {
                                    const isSelected = categoryId === category.id
                                    return (
                                        <motion.button
                                            layout
                                            key={category.id}
                                            type="button"
                                            onClick={() => isEditingCategories ? handleDeleteCategory(category.id, category.name) : setCategoryId(category.id)}
                                            className={`relative flex flex-col items-center justify-center p-3 rounded-2xl gap-1.5 transition-all ${isSelected ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30 scale-105 z-10' : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 shadow-sm hover:shadow-md hover:scale-105 border border-slate-100 dark:border-slate-700/50'}`}
                                        >
                                            <span className="text-2xl drop-shadow-sm">{getCategoryEmoji(category.icon)}</span>
                                            <span className="text-[9px] sm:text-[10px] font-bold leading-tight line-clamp-2 w-full text-center break-words opacity-90">{category.name}</span>
                                            {isEditingCategories && (
                                                <div className="absolute -top-1 -right-1 bg-rose-500 text-white rounded-full p-1 shadow-md">
                                                    <X size={10} strokeWidth={3} />
                                                </div>
                                            )}
                                        </motion.button>
                                    )
                                })}
                            </AnimatePresence>
                            <button
                                type="button"
                                onClick={() => setShowCategoryModal(true)}
                                className="flex flex-col items-center justify-center p-3 rounded-2xl gap-1.5 border-2 border-dashed border-slate-300 dark:border-slate-600 bg-transparent text-slate-400 hover:text-blue-600 hover:border-blue-400 dark:hover:text-blue-400 dark:hover:border-blue-500 transition-all hover:bg-blue-50 dark:hover:bg-blue-900/20"
                            >
                                <Plus size={24} />
                                <span className="text-[9px] font-black tracking-widest">NUEVA</span>
                            </button>
                        </div>
                    </div>
                    <div className="pt-2">
                        <AnomalyAlert amount={parseFloat(amount) || 0} categoryId={categoryId} type={type} />
                    </div>
                </div>
            </div>

            {/* ADVANCED OPTIONS / FISCAL ACCORDION */}
            <div className="mt-8">
                {!firstRun && (
                    <div className="space-y-3">
                        <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                            <button
                                type="button"
                                onClick={() => setShowDetails(!showDetails)}
                                className="w-full flex items-center justify-between px-6 py-4 bg-transparent border-0 text-left text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                            >
                                <div className="flex flex-col">
                                    <span className="font-black text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                        <span>🧾 Comprobante Fiscal & Opciones</span>
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-500 mt-0.5">Facturas con RUC, Boletas, Cuotas de tarjeta</span>
                                </div>
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 transition-transform duration-300 ${showDetails ? 'rotate-180' : ''}`}>
                                    <svg width="12" height="8" viewBox="0 0 12 8" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M1.5 1.5L6 6L10.5 1.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                </div>
                            </button>
                            
                            {(installments > 1 || documentType !== 'none' || eventId) && !showDetails && (
                                <div className="flex flex-wrap gap-2 px-6 pb-4 pt-1">
                                    {documentType !== 'none' && (
                                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-black bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-sm uppercase tracking-wider">
                                            🧾 {documentType} {ruc ? `(${ruc})` : ''}
                                        </span>
                                    )}
                                    {installments > 1 && (
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shadow-sm">
                                            💳 {installments} cuotas
                                        </span>
                                    )}
                                    {eventId && (
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-sm">
                                            Evento vinculado
                                        </span>
                                    )}
                                </div>
                            )}

                            <AnimatePresence initial={false}>
                                {showDetails && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="overflow-hidden bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800"
                                    >
                                        <div className="p-6 grid md:grid-cols-2 gap-8">
                                            {/* LEFT ADVANCED */}
                                            <div className="space-y-6">
                                                {/* CC Installments Selector (tarjeta de crédito) */}
                                                {type === 'expense' && accountId && accounts.find(a => a.id === accountId)?.type === 'credit' && (
                                                    <div className="space-y-2">
                                                        <label className="text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-widest flex items-center gap-1.5">
                                                            <Sparkles size={12} /> Dividir en Cuotas
                                                        </label>
                                                        <div className="flex bg-rose-50 dark:bg-rose-950/30 rounded-2xl p-1.5 border border-rose-200/50 dark:border-rose-900/50 gap-1 flex-wrap">
                                                            {[1, 2, 3, 6, 12, 18, 24, 36].map((n) => (
                                                                <button
                                                                    key={n}
                                                                    type="button"
                                                                    onClick={() => setInstallments(n)}
                                                                    className={`flex-1 min-w-[2.5rem] py-2.5 text-[10px] font-black rounded-xl transition-all ${installments === n ? 'bg-white dark:bg-rose-900/50 border border-rose-200 dark:border-rose-700 text-rose-600 dark:text-rose-300 shadow-sm' : 'border border-transparent text-slate-500 dark:text-slate-400 hover:bg-rose-100/50 dark:hover:bg-rose-900/20'}`}
                                                                >
                                                                    {n === 1 ? '1 armada' : `${n}c`}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        <p className="text-[9px] font-bold text-slate-400">
                                                            {installments > 1 ? `Genera una deuda automática de ${installments} cuotas.` : 'Pago directo.'}
                                                        </p>
                                                    </div>
                                                )}

                                                {/* Evento / Viaje */}
                                                {isPremium && (
                                                    <div className="space-y-2">
                                                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                                            Evento o Viaje
                                                        </label>
                                                        <select
                                                            value={eventId}
                                                            onChange={(e) => setEventId(e.target.value)}
                                                            className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-bold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                                        >
                                                            <option value="">Ninguno</option>
                                                            {events.map(event => (
                                                                <option key={event.id} value={event.id}>{event.icon} {event.name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                )}
                                            </div>

                                            {/* RIGHT ADVANCED: Comprobante */}
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                                        Comprobante Fiscal
                                                    </label>
                                                    <div className="flex bg-slate-100 dark:bg-slate-800/80 rounded-2xl p-1.5 border border-slate-200 dark:border-slate-700 gap-1 flex-wrap">
                                                        {['none', 'boleta', 'factura', 'recibo'].map((dt) => (
                                                            <button
                                                                key={dt}
                                                                type="button"
                                                                onClick={() => setDocumentType(dt as any)}
                                                                className={`flex-1 min-w-[4rem] py-2.5 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all border ${documentType === dt ? 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-blue-600 dark:text-blue-400 shadow-sm' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                                                            >
                                                                {dt === 'none' ? 'NO' : dt}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                {documentType !== 'none' && (
                                                    <motion.div
                                                        initial={{ opacity: 0, y: -10 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        className="space-y-3 pt-2"
                                                    >
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div className="space-y-1.5">
                                                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
                                                                    {documentType === 'factura' ? 'RUC' : 'ID / DNI'}
                                                                </label>
                                                                <Input
                                                                    placeholder={documentType === 'factura' ? '20000000001' : '12345678'}
                                                                    value={ruc}
                                                                    onChange={(e) => setRuc(e.target.value)}
                                                                    className="h-11 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                                                />
                                                                {documentType === 'factura' && recentRucs.length > 0 && ruc.length < 5 && (
                                                                    <div className="flex flex-wrap gap-1.5 px-1 pt-1">
                                                                        {recentRucs.slice(0, 3).map(r => (
                                                                            <button key={r} type="button" onClick={() => setRuc(r)} className="text-[9px] font-bold text-blue-600 dark:text-blue-400 hover:underline bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full">{r}</button>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
                                                                    Serie-Num
                                                                </label>
                                                                <Input
                                                                    placeholder="F001-..."
                                                                    value={documentNumber}
                                                                    onChange={(e) => setDocumentNumber(e.target.value)}
                                                                    className="h-11 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                                                />
                                                            </div>
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
                                                                Razón Social
                                                            </label>
                                                            <Input
                                                                placeholder="Empresa S.A.C."
                                                                value={socialReason}
                                                                onChange={(e) => setSocialReason(e.target.value)}
                                                                className="h-11 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                                            />
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
                                                                Emisión
                                                            </label>
                                                            <input
                                                                type="date"
                                                                value={emissionDate}
                                                                onChange={(e) => setEmissionDate(e.target.value)}
                                                                className="w-full h-11 px-3 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                                            />
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                )}
            </div>

            {/* FOOTER ACTIONS */}
            <div className="flex flex-col mt-auto pt-8 pb-4">
                {!editLocked && !initialData && !firstRun && (
                    <div className="flex items-center justify-end mb-4 px-2">
                        <label className="flex items-center gap-3 text-[11px] font-black text-slate-500 dark:text-slate-400 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition-colors uppercase tracking-widest">
                            <input
                                type="checkbox"
                                checked={keepOpen}
                                onChange={(e) => setKeepOpen(e.target.checked)}
                                className="w-5 h-5 rounded-md border-2 border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 dark:bg-slate-800 transition-all cursor-pointer"
                            />
                            Guardar y añadir otro
                        </label>
                    </div>
                )}

                <div className="flex gap-4">
                    <Button 
                        type="button" 
                        variant="outline" 
                        onClick={onCancel} 
                        className="flex-1 rounded-full h-[60px] border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-black tracking-widest"
                    >
                        CANCELAR
                    </Button>
                    <Button 
                        type="submit" 
                        isLoading={loading} 
                        disabled={editLocked} 
                        className={`flex-[1.5] rounded-full h-[60px] text-sm font-black tracking-widest shadow-xl border-0 transform active:scale-95 transition-all flex items-center justify-center gap-2 ${
                            editLocked 
                                ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed shadow-none' 
                                : 'bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 hover:shadow-2xl'
                        }`}
                    >
                        {editLocked ? <LockIcon size={18} /> : null}
                        {editLocked 
                            ? 'BLOQUEADO' 
                            : (initialData ? 'ACTUALIZAR' : firstRun ? 'GUARDAR Y CONTINUAR' : `REGISTRAR ${type === 'income' ? 'INGRESO' : 'GASTO'}`)}
                    </Button>
                </div>
            </div>

            {/* Category Creation Modal */}
            <AnimatePresence>
                {showCategoryModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 10 }}
                            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[2rem] p-8 shadow-2xl border border-slate-100 dark:border-slate-800 relative"
                        >
                            <button
                                onClick={() => setShowCategoryModal(false)}
                                className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors bg-slate-100 dark:bg-slate-800 p-2 rounded-full"
                            >
                                <X size={16} strokeWidth={3} />
                            </button>

                            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-8 tracking-tight">
                                Nueva Categoría
                            </h3>

                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Nombre</label>
                                    <Input
                                        autoFocus
                                        placeholder="Ej: Suscripciones, Taxi..."
                                        value={newCategoryName}
                                        onChange={(e) => setNewCategoryName(e.target.value)}
                                        className="h-14 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 rounded-2xl font-bold"
                                    />
                                    {newCategoryName.trim() && isDefaultCategoryName(newCategoryName) && (
                                        <p className="text-xs font-bold text-amber-600 dark:text-amber-500 mt-2">
                                            {DEFAULT_CATEGORY_NAME_ERROR}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Icono</label>
                                    <div className="grid grid-cols-6 gap-2 mb-4 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        {['🍔', '🍕', '☕', '🛒', '🛍️', '💊',
                                            '🚗', '🚕', '✈️', '🏠', '💡', '📱',
                                            '🎮', '🎬', '🏋️', '📚', '🎁', '🐾',
                                            '💰', '💸', '💳', '🔧', '👶', '❤️',
                                            '🎓', '🏥', '🚌', '🍽️', '👗', '💇',
                                            '💻', '🔌', '📡', '🧼', '🧹', '🚬'].map(icon => (
                                                <button
                                                    key={icon}
                                                    type="button"
                                                    onClick={() => setNewCategoryIcon(icon)}
                                                    className={`aspect-square flex items-center justify-center text-xl rounded-xl transition-all ${newCategoryIcon === icon ? 'bg-blue-600 text-white shadow-lg scale-110 z-10' : 'bg-transparent text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                                                >
                                                    {icon}
                                                </button>
                                            ))}
                                    </div>
                                    <div className="flex gap-3 items-center bg-slate-50 dark:bg-slate-800/50 p-2 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-2">Propio:</span>
                                        <input
                                            type="text"
                                            maxLength={2}
                                            value={newCategoryIcon}
                                            onChange={(e) => setNewCategoryIcon(e.target.value)}
                                            className="w-14 h-14 text-center text-2xl rounded-xl border-0 bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>
                                </div>

                                <Button
                                    onClick={() => handleCreateCategory(newCategoryName, newCategoryIcon)}
                                    className="w-full h-14 mt-4 bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-900 font-black tracking-widest rounded-full shadow-xl border-0 transition-transform active:scale-95"
                                    disabled={!newCategoryName.trim() || isDefaultCategoryName(newCategoryName)}
                                >
                                    CREAR CATEGORÍA
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </form>
        </div>
    )
}
