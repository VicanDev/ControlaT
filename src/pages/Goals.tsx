import { useEffect, useState, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { goalService, type Goal, type GoalLog } from '../services/goals'
import { PremiumModal } from '../components/PremiumModal'
import { Button } from '../components/ui/Button'
import { GoalWithdrawModal } from '../components/goals/GoalWithdrawModal'
import { GoalCelebrationModal } from '../components/goals/GoalCelebrationModal'
import { useCurrency, convertAmount } from '../context/CurrencyContext'
import { toast } from 'react-hot-toast'
import { validateGoal } from '../schemas/financial'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { Plus, Target, Trophy, Calendar as CalendarIcon, MoreVertical, Trash2, TrendingUp, Wallet, ArrowRightLeft, ShieldCheck, History, MoveDown, RefreshCw, Pencil, Lock, Zap } from 'lucide-react'
import { getCurrencySymbol } from '../context/CurrencyContext'
import { useUserCurrencies } from '../hooks/useUserCurrencies'
import { AccountSelector } from '../components/accounts/AccountSelector'
import type { CurrencyCode, Account, Category } from '../types'
import { accountService } from '../services/accounts'
import { transactionService } from '../services/transactions'
import { validateSufficientBalance } from '../utils/balanceValidation'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { InfoBadge } from '../components/ui/InfoBadge'
import { HelpCircle } from 'lucide-react'
import { todayLocal } from '../utils/dateParser'
import { parseDateLocal } from '../utils/dateParser'
import { recordUserActivity } from '../services/userActivity'
import { useAccountProfiles } from '../hooks/useJointAccount'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '../context/WorldContext'
import { useGoals } from '../hooks/useGoals'
import { usePlatform } from '../context/PlatformContext'
import { cn } from '@/lib/utils'
import { FREE_TIER_LIMITS } from '../utils/tierConfig'

type GoalsVariant = 'default' | 'next'

export default function Goals({ variant = 'default' }: { variant?: GoalsVariant }) {
    const isNext = variant === 'next'
    const { format: formatMoney, rates, currency: userCurrency } = useCurrency()
    const { checkMission } = useGamification()
    const { isPremium, profile } = useProfile()
    const { user: authUser } = useAuth()
    const { hidePremiumLockUi } = usePlatform()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const queryClient = useQueryClient()
    const [showPremiumModal, setShowPremiumModal] = useState(false)
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const { data: goals = [] as Goal[], isLoading, refetch } = useGoals(mode)
    const [accounts, setAccounts] = useState<Account[]>([])
    const [categories, setCategories] = useState<Category[]>([])
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null)
    const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
    const location = useLocation()
    const [newGoal, setNewGoal] = useState({
        name: '',
        target_amount: '',
        deadline: '',
        currency: userCurrency,
        world: 'personal' as 'personal' | 'joint',
        is_auto_save: false,
        auto_save_amount: '',
        auto_save_frequency: 'monthly' as 'monthly' | 'biweekly' | 'weekly',
        auto_save_day: '1',
        auto_save_account_id: ''
    })
    const userCurrencies = useUserCurrencies(newGoal.currency)

    // Sincronizar el mundo de la nueva meta cuando cambia el contexto (si no se está editando)
    useEffect(() => {
        if (!editingGoal) {
            setNewGoal(prev => ({ ...prev, world: 'personal' }))
        }
    }, [mode, editingGoal])

    // Contribution Modal State
    const [contributionModalOpen, setContributionModalOpen] = useState(false)
    const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null)
    const [contributionAmount, setContributionAmount] = useState('')
    const [sourceAccountId, setSourceAccountId] = useState('')
    const [manualExchangeRate, setManualExchangeRate] = useState('')
    const [isSaving, setIsSaving] = useState(false)

    // Withdraw Modal
    const [withdrawModalOpen, setWithdrawModalOpen] = useState(false)
    const [goalToWithdraw, setGoalToWithdraw] = useState<Goal | null>(null)

    // Celebration Modal
    const [celebrationModalOpen, setCelebrationModalOpen] = useState(false)
    const [completedGoal, setCompletedGoal] = useState<Goal | null>(null)
    const [activeFilter, setActiveFilter] = useState<'all' | 'personal' | 'spouse' | 'joint'>('all')

    // Partner Auto-Save Modal State
    const [partnerAutoSaveModalOpen, setPartnerAutoSaveModalOpen] = useState(false)
    const [partnerAutoSaveGoal, setPartnerAutoSaveGoal] = useState<Goal | null>(null)
    const [partnerAutoSaveForm, setPartnerAutoSaveForm] = useState({
        partner_is_auto_save: false,
        partner_auto_save_amount: '',
        partner_auto_save_frequency: 'monthly' as 'monthly' | 'biweekly' | 'weekly',
        partner_auto_save_day: '1',
        partner_auto_save_account_id: ''
    })
    const [isSavingPartnerAutoSave, setIsSavingPartnerAutoSave] = useState(false)

    // Goal Details Modal
    const [detailsModalOpen, setDetailsModalOpen] = useState(false)
    const [goalLogs, setGoalLogs] = useState<GoalLog[]>([])
    const [isLoadingLogs, setIsLoadingLogs] = useState(false)

    const fetchData = useCallback(async () => {
        try {
            const [accsRes, cats] = await Promise.all([
                mode === 'joint' 
                    ? Promise.all([
                        accountService.getAccounts(undefined, 'personal'),
                        accountService.getAccounts(undefined, 'joint')
                    ]).then(([p, j]) => [...p, ...j])
                    : accountService.getAccounts(undefined, 'personal'),
                transactionService.getCategories(),
            ])
            const accs = Array.isArray(accsRes) ? accsRes : []
            setAccounts(accs.filter(a => a.type === 'savings' || a.type === 'debit' || a.type === 'cash'))
            setCategories(cats)
        } catch (error) {
            console.error('Error loading accounts/categories:', error)
        }
    }, [mode])

    useEffect(() => {
        const run = () => void fetchData()
        if (isIOS()) {
            const t = setTimeout(run, 800)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2000 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [fetchData])

    useEffect(() => {
        // evitar menús colgando al cambiar de mundo
        setActiveMenuId(null)
    }, [mode])




    useEffect(() => {
        if (location.state?.openCreateModal) {
            setEditingGoal(null)
            setIsModalOpen(true)
            window.history.replaceState({}, document.title)
        }
        // Carga diferida: invalidar caché React Query de deudas tras primer paint (alineado con Cuentas)
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['goals'], exact: false })
            }
        }
        if (isIOS()) {
            const t = setTimeout(run, 400)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [queryClient, location.state?.openCreateModal, mode])

    // Smart Onboarding: pre-llenar meta desde profile.savings_goal cuando viene desde onboarding
    useEffect(() => {
        const state = location.state as { suggestFromSavingsGoal?: number; suggestCurrency?: string } | undefined
        if (state?.suggestFromSavingsGoal != null && state.suggestFromSavingsGoal > 0) {
            setNewGoal(prev => ({
                ...prev,
                target_amount: String(state.suggestFromSavingsGoal),
                currency: (state.suggestCurrency as CurrencyCode) || userCurrency,
                world: mode
            }))
            setEditingGoal(null)
            setIsModalOpen(true)
            window.history.replaceState({}, document.title)
        }
    }, [location.state, userCurrency])

    // Si el usuario abre el modal de aporte antes de que fetchData termine, cargar cuentas bajo demanda
    useEffect(() => {
        if (contributionModalOpen && accounts.length === 0) {
            void fetchData()
        }
    }, [contributionModalOpen, accounts.length, fetchData])

    // iOS PWA: al volver a visible, refrescar metas y cuentas/categorías
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void refetch()
            void fetchData()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [refetch, fetchData])

    // iOS PWA: modal de detalle con historial — refrescar logs al volver
    useEffect(() => {
        if (!isIOS() || !detailsModalOpen || !selectedGoal?.id) return
        const goalId = selectedGoal.id
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void (async () => {
                setIsLoadingLogs(true)
                try {
                    const logs = await goalService.getGoalLogs(goalId)
                    setGoalLogs(logs)
                } catch (error) {
                    console.error('Error loading logs:', error)
                } finally {
                    setIsLoadingLogs(false)
                }
            })()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [detailsModalOpen, selectedGoal?.id])

    async function handleDeleteGoal(id: string) {
        if (!window.confirm('¿Estás seguro de que deseas eliminar esta meta?')) return

        try {
            await goalService.deleteGoal(id)
            toast.success('Meta eliminada')
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['goals', authUser.id, mode] })
            }
            void refetch()
        } catch (error) {
            toast.error('Error al eliminar')
        }
    }


    function openEditModal(goal: Goal) {
        setEditingGoal(goal)
        setNewGoal({
            name: goal.name,
            target_amount: goal.target_amount.toString(),
            deadline: goal.deadline ? goal.deadline.split('T')[0] : '',
            currency: (goal.currency as CurrencyCode) || userCurrency,
            world: (goal as any).world || 'personal',
            is_auto_save: goal.is_auto_save || false,
            auto_save_amount: goal.auto_save_amount ? String(goal.auto_save_amount) : '',
            auto_save_frequency: goal.auto_save_frequency || 'monthly',
            auto_save_day: goal.auto_save_day ? String(goal.auto_save_day) : '1',
            auto_save_account_id: goal.auto_save_account_id || ''
        })
        setIsModalOpen(true)
        setActiveMenuId(null)
    }

    function openPartnerAutoSaveModal(goal: Goal) {
        setPartnerAutoSaveGoal(goal)
        setPartnerAutoSaveForm({
            partner_is_auto_save: goal.partner_is_auto_save || false,
            partner_auto_save_amount: goal.partner_auto_save_amount ? String(goal.partner_auto_save_amount) : '',
            partner_auto_save_frequency: goal.partner_auto_save_frequency || 'monthly',
            partner_auto_save_day: goal.partner_auto_save_day ? String(goal.partner_auto_save_day) : '1',
            partner_auto_save_account_id: goal.partner_auto_save_account_id || ''
        })
        setPartnerAutoSaveModalOpen(true)
    }

    async function handleSavePartnerAutoSave(e: React.FormEvent) {
        e.preventDefault()
        if (!partnerAutoSaveGoal) return

        const isAuto = partnerAutoSaveForm.partner_is_auto_save
        const amount = isAuto && partnerAutoSaveForm.partner_auto_save_amount ? parseFloat(partnerAutoSaveForm.partner_auto_save_amount) : null
        const day = isAuto && partnerAutoSaveForm.partner_auto_save_day ? parseInt(partnerAutoSaveForm.partner_auto_save_day, 10) : null
        const accountId = isAuto ? partnerAutoSaveForm.partner_auto_save_account_id || null : null

        if (isAuto) {
            if (!amount || amount <= 0) {
                toast.error('Ingresa un monto válido para tu aporte automático')
                return
            }
            if (!accountId) {
                toast.error('Selecciona la cuenta de la que se debitará tu aporte')
                return
            }
            if (!day || day < 1 || day > 31) {
                toast.error('El día de ahorro debe estar entre 1 y 31')
                return
            }
        }

        try {
            setIsSavingPartnerAutoSave(true)
            await goalService.updateGoal(partnerAutoSaveGoal.id, {
                partner_is_auto_save: isAuto,
                partner_auto_save_amount: amount,
                partner_auto_save_frequency: isAuto ? partnerAutoSaveForm.partner_auto_save_frequency : null,
                partner_auto_save_day: day,
                partner_auto_save_account_id: accountId
            })

            toast.success(isAuto ? '⚡ Aporte automático en pareja configurado' : 'Aporte automático desactivado')
            setPartnerAutoSaveModalOpen(false)
            setPartnerAutoSaveGoal(null)
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['goals', authUser.id, mode] })
            }
            void refetch()
        } catch (err) {
            console.error('Error saving partner auto save:', err)
            toast.error('Error al guardar configuración')
        } finally {
            setIsSavingPartnerAutoSave(false)
        }
    }

    async function fetchGoalDetails(goal: Goal) {
        try {
            setSelectedGoal(goal)
            setDetailsModalOpen(true)
            setIsLoadingLogs(true)
            const logs = await goalService.getGoalLogs(goal.id)
            setGoalLogs(logs)
        } catch (error) {
            console.error('Error loading logs:', error)
            toast.error('Error al cargar historial')
        } finally {
            setIsLoadingLogs(false)
        }
    }

    async function handleSyncGoal() {
        if (!selectedGoal) return
        try {
            setIsLoadingLogs(true)
            const { data: { user: authUser } } = await supabase.auth.getUser()
            if (!authUser) throw new Error('No owner')

            // 1. Obtener logs de la meta (Fuente de verdad de los aportes)
            const logs = await goalService.getGoalLogs(selectedGoal.id)
            const realTotal = Math.round(logs.reduce((sum, log) => sum + Number(log.amount_goal_currency), 0) * 100) / 100

            // 2. REPARACIÓN PROACTIVA: Vincular transacciones huérfanas
            // Debido a que antes el account_id se filtraba en el esquema, buscamos transacciones sin cuenta
            // que correspondan a estos logs y las vinculamos usando el nombre de cuenta guardado en el log.
            for (const log of logs) {
                if (log.transaction_id && log.description?.startsWith('Descuento de cuenta: ')) {
                    const accountName = log.description.replace('Descuento de cuenta: ', '').trim()

                    // Consultar estado actual de la transacción
                    const { data: currentTx } = await supabase
                        .from('transactions')
                        .select('account_id')
                        .eq('id', log.transaction_id)
                        .maybeSingle()

                    if (currentTx && !currentTx.account_id) {
                        const targetAccount = accounts.find(a =>
                            a.name === accountName &&
                            (a.user_id === authUser.id)
                        )

                        if (targetAccount) {
                            await supabase
                                .from('transactions')
                                .update({ account_id: targetAccount.id })
                                .eq('id', log.transaction_id)
                        }
                    }
                }
            }

            // 3. Actualizar el monto de la meta
            await goalService.updateGoalAmount(selectedGoal.id, realTotal)

            // 4. Refrescar logs y datos de la meta
            const updatedLogs = await goalService.getGoalLogs(selectedGoal.id)
            setGoalLogs(updatedLogs)
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['goals', authUser.id, mode] })
            }
            void refetch()
            setSelectedGoal({ ...selectedGoal, current_amount: realTotal })

            toast.success('Saldo sincronizado y vinculaciones corregidas 🔄✨')
        } catch (error) {
            console.error('Error syncing goal:', error)
            toast.error('Error al sincronizar saldo')
        } finally {
            setIsLoadingLogs(false)
        }
    }

    async function handleSaveGoal(e: React.FormEvent) {
        e.preventDefault()
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const isAuto = newGoal.is_auto_save
            const autoAmount = isAuto && newGoal.auto_save_amount ? parseFloat(newGoal.auto_save_amount) : null
            const autoDay = isAuto && newGoal.auto_save_day ? parseInt(newGoal.auto_save_day, 10) : null
            const autoAccount = isAuto ? newGoal.auto_save_account_id || null : null

            if (isAuto) {
                if (!autoAmount || autoAmount <= 0) {
                    toast.error('Ingresa un monto válido para el ahorro automático')
                    return
                }
                if (!autoAccount) {
                    toast.error('Selecciona la cuenta de la que se debitará el ahorro automático')
                    return
                }
                if (!autoDay || autoDay < 1 || autoDay > 31) {
                    toast.error('El día de ahorro debe estar entre 1 y 31')
                    return
                }
            }

            const validationData = {
                name: newGoal.name,
                target_amount: parseFloat(newGoal.target_amount),
                current_amount: editingGoal ? editingGoal.current_amount : 0,
                deadline: newGoal.deadline || undefined, // Evitamos 'null' para cumplir con la interfaz
                user_id: user.id,
                currency: newGoal.currency,
                world: newGoal.world as 'personal' | 'joint',
                is_auto_save: isAuto,
                auto_save_amount: autoAmount,
                auto_save_frequency: isAuto ? newGoal.auto_save_frequency : null,
                auto_save_day: autoDay,
                auto_save_account_id: autoAccount
            }

            const validation = validateGoal(validationData)

            if (!validation.success) {
                const error = validation.error.issues[0]
                toast.error(`Validación fallida: ${error.message}`)
                return
            }

            if (editingGoal) {
                await goalService.updateGoal(editingGoal.id, {
                    name: validationData.name,
                    target_amount: validationData.target_amount,
                    deadline: validationData.deadline,
                    currency: validationData.currency,
                    world: validationData.world,
                    is_auto_save: validationData.is_auto_save,
                    auto_save_amount: validationData.auto_save_amount,
                    auto_save_frequency: validationData.auto_save_frequency,
                    auto_save_day: validationData.auto_save_day,
                    auto_save_account_id: validationData.auto_save_account_id
                })
                toast.success('Meta actualizada')
            } else {
                await goalService.createGoal(validationData)
                recordUserActivity(user.id).catch(() => {})
                toast.success('Meta creada con éxito 🚀')
                checkMission('CREATE_GOAL') // Gamification Trigger
            }

            setIsModalOpen(false)
            setNewGoal({
                name: '',
                target_amount: '',
                deadline: '',
                currency: userCurrency,
                world: 'personal',
                is_auto_save: false,
                auto_save_amount: '',
                auto_save_frequency: 'monthly',
                auto_save_day: '1',
                auto_save_account_id: ''
            })
            setEditingGoal(null)
            
            if (user?.id) {
                queryClient.invalidateQueries({ queryKey: ['goals', user.id, mode] })
            }
            void refetch()

        } catch (error) {
            console.error(error)
            toast.error('Error al guardar la meta')
        }
    }

    const getAvailableBalance = (account: Account) => {
        if (account.type === 'credit') {
            return (account.credit_limit || 0) - account.balance
        }
        return account.balance
    }

    async function handleAddMoney(e: React.FormEvent) {
        e.preventDefault()
        if (!selectedGoal) return

        const amount = parseFloat(contributionAmount)
        if (isNaN(amount) || amount <= 0) return toast.error('Monto inválido')

        const sourceAccount = accounts.find(a => a.id === sourceAccountId)
        if (!sourceAccount) return toast.error('Selecciona una cuenta de origen')

        const goalCurrency = selectedGoal.currency || 'PEN'
        const accountCurrency = (sourceAccount.currency || 'PEN') as CurrencyCode

        let deductionAmount = amount
        let exchangeRate = 1

        if (goalCurrency !== accountCurrency) {
            exchangeRate = parseFloat(manualExchangeRate)
            if (isNaN(exchangeRate) || exchangeRate <= 0) {
                return toast.error('Ingresa un tipo de cambio válido')
            }
            deductionAmount = amount * exchangeRate
        }

        const balanceCheck = validateSufficientBalance({
            account: sourceAccount,
            amount: deductionAmount,
            transactionCurrency: accountCurrency
        })
        if (!balanceCheck.isValid) {
            return toast.error(balanceCheck.errorMessage || `Saldo insuficiente en ${sourceAccount.name}`)
        }

        try {
            setIsSaving(true)
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No user')

            // 1. Create audit transaction (Expense)
            // Use 'ahorro' category. Look for exact match or includes, and type 'expense'.
            let savingCategory = categories.find(c =>
                (c.name.toLowerCase() === 'ahorro' || c.name.toLowerCase().includes('ahorro')) &&
                c.type === 'expense'
            )

            // If no saving category is found, use the first available category as fallback but log warning
            if (!savingCategory) {
                console.warn('No "Ahorro" category found. Using fallback.')
                savingCategory = categories[0]
            }

            const txResult = await transactionService.addTransaction({
                description: `Ahorro: ${selectedGoal.name}`,
                amount: deductionAmount,
                type: 'expense',
                date: todayLocal(),
                category_id: savingCategory?.id || null,
                account_id: sourceAccountId,
                user_id: user.id,
                currency: accountCurrency,
                exchange_rate: 1 // Amount is already in account currency
            })

            // 1.5 Register Traceability Log
            await goalService.registerGoalLog({
                goal_id: selectedGoal.id,
                transaction_id: txResult.id,
                amount_goal_currency: amount,
                amount_source_currency: deductionAmount,
                source_currency: accountCurrency,
                exchange_rate: exchangeRate,
                description: `Descuento de cuenta: ${sourceAccount.name}`
            })

            // 2. Update goal progress (redondeo financiero a 2 decimales)
            const newAmount = Math.round((selectedGoal.current_amount + amount) * 100) / 100
            await goalService.updateGoalAmount(selectedGoal.id, newAmount)

            // Check for completion
            if (newAmount >= selectedGoal.target_amount) {
                setCompletedGoal({ ...selectedGoal, current_amount: newAmount })
                setCelebrationModalOpen(true)
                // checkMission('GOAL_COMPLETED') // TODO: Add mission type
            }

            toast.success(`🎉 ¡Excelentes noticias! Has reservado ${getCurrencySymbol(accountCurrency as any)} ${deductionAmount.toLocaleString()} de tu cuenta "${sourceAccount.name}" para tu meta.`)

            setContributionModalOpen(false)
            setContributionAmount('')
            setSourceAccountId('')
            setManualExchangeRate('')

            fetchData() // Refresh accounts balance

            // Invalidate queries for dashboard
            if (user?.id) {
                queryClient.invalidateQueries({ queryKey: ['goals'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            }
            void refetch()
            checkMission('ADD_SAVINGS') // Gamification Trigger

        } catch (error) {
            console.error(error)
            toast.error('Error al procesar el ahorro')
        } finally {
            setIsSaving(false)
        }
    }

    const filteredGoals = goals.filter(g => {
        if (activeFilter === 'all') return true
        if (activeFilter === 'joint') return g.world === 'joint'
        if (activeFilter === 'personal') return g.user_id === authUser?.id
        if (activeFilter === 'spouse') return g.user_id !== authUser?.id
        return true
    })

    const totalSavedRaw = filteredGoals.reduce((acc, g) => {
        const goalCur = (g.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(g.current_amount, goalCur, userCurrency, rates)
    }, 0)
    const totalSaved = Math.round(totalSavedRaw * 100) / 100

    const totalTargetRaw = filteredGoals.reduce((acc, g) => {
        const goalCur = (g.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(g.target_amount, goalCur, userCurrency, rates)
    }, 0)
    const totalTarget = Math.round(totalTargetRaw * 100) / 100

    const totalProgress = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0

    const goalsInfoBadge = (
        <InfoBadge
            title="Tus Sueños Financieros"
            description="Transforma tus deseos en metas alcanzables con seguimiento en tiempo real."
            bulletPoints={[
                "Reserva de Capital: El dinero que sumas se descuenta de tu saldo real para 'bloquearlo' hacia tu meta.",
                "Multimoneda: Crea metas en dólares o tu moneda local con conversión automática.",
                "Retiros Flexibles: Si surge una emergencia, puedes retirar dinero de la meta y devolverlo a tu cuenta.",
                "Proyecciones: Visualiza qué porcentaje te falta y celebra tus logros con confetti al llegar al 100%."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    const canCreateGoal = isPremium || goals.length < FREE_TIER_LIMITS.GOALS_COUNT

    const goalsTopToolbar = (
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <Button
                onClick={() => {
                    if (!canCreateGoal) {
                        setShowPremiumModal(true)
                        return
                    }
                    setEditingGoal(null)
                    setNewGoal({
                        name: '',
                        target_amount: '',
                        deadline: '',
                        currency: userCurrency,
                        world: mode,
                        is_auto_save: false,
                        auto_save_amount: '',
                        auto_save_frequency: 'monthly',
                        auto_save_day: '1',
                        auto_save_account_id: ''
                    })
                    setIsModalOpen(true)
                }}
                className={
                    canCreateGoal
                        ? isNext
                            ? isJointWorld
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 px-4 h-10 rounded-xl font-bold transition-all active:scale-95 text-[11px] flex items-center justify-center gap-1.5'
                                : 'bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-500/20 px-4 h-10 rounded-xl font-bold transition-all active:scale-95 text-[11px] flex items-center justify-center gap-1.5'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/20 px-4 h-10 rounded-xl font-bold transition-all active:scale-95 text-sm flex items-center justify-center gap-1.5'
                        : isNext
                            ? 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-gray-500 px-4 h-10 rounded-xl font-bold transition-all text-[11px] border border-dashed border-gray-300 dark:border-slate-600 hover:border-primary-400 hover:text-primary-600 flex items-center justify-center gap-1.5'
                            : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-gray-500 px-4 h-10 rounded-xl font-bold transition-all text-sm border border-dashed border-gray-300 dark:border-slate-600 hover:border-emerald-400 hover:text-emerald-500 flex items-center justify-center gap-1.5'
                }
            >
                {canCreateGoal ? (
                    <Plus className="h-4 w-4 shrink-0" />
                ) : (
                    !hidePremiumLockUi && <Lock className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">Nueva Meta</span>
                {!isPremium && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white/20 dark:bg-white/10 text-white dark:text-slate-200">
                        {goals.length}/{FREE_TIER_LIMITS.GOALS_COUNT}
                    </span>
                )}
            </Button>

            {/* Filtros de Identidad (Chips) - Contenedor independiente */}
            {isJointWorld && goals.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-x-auto no-scrollbar">
                    <button
                        onClick={() => setActiveFilter('all')}
                        className={cn(
                            "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border",
                            activeFilter === 'all'
                                ? "bg-gradient-to-r from-purple-600 to-blue-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/30 ring-2 ring-indigo-400/40"
                                : "bg-white dark:bg-slate-900/50 text-slate-400 dark:text-slate-400 border-gray-100 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-slate-800/50"
                        )}
                    >
                        <Trophy size={12} />
                        TODOS
                    </button>
                    <button
                        onClick={() => setActiveFilter('personal')}
                        className={cn(
                            "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border",
                            activeFilter === 'personal'
                                ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/40"
                                : "bg-white dark:bg-slate-900/50 text-blue-500 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 hover:bg-blue-50/50 dark:hover:bg-blue-900/20"
                        )}
                    >
                        <span className="text-xs">👤</span>
                        {profile?.full_name?.split(' ')[0] || profiles?.find(p => p.id === authUser?.id)?.full_name?.split(' ')[0] || 'Tú'}
                    </button>
                    <button
                        onClick={() => setActiveFilter('spouse')}
                        className={cn(
                            "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border",
                            activeFilter === 'spouse'
                                ? "bg-purple-600 border-purple-600 text-white shadow-md shadow-purple-500/25 ring-2 ring-purple-400/40"
                                : "bg-white dark:bg-slate-900/50 text-purple-500 dark:text-purple-400 border-purple-100 dark:border-purple-900/30 hover:bg-purple-50/50 dark:hover:bg-purple-900/20"
                        )}
                    >
                        <span className="text-xs">👤</span>
                        {profiles?.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || 'Pareja'}
                    </button>
                    <button
                        onClick={() => setActiveFilter('joint')}
                        className={cn(
                            "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border",
                            activeFilter === 'joint'
                                ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-2 ring-indigo-400/40"
                                : "bg-white dark:bg-slate-900/50 text-indigo-500 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20"
                        )}
                    >
                        <span className="text-xs">👥</span>
                        COMPARTIDO
                    </button>
                </div>
            )}
        </div>
    )

    if (isLoading && goals.length === 0) {
        return (
            <div className="flex justify-center items-center h-[calc(100vh-200px)]">
                <div className={`animate-spin rounded-full h-12 w-12 border-b-2 ${isNext ? isJointWorld ? 'border-indigo-600' : 'border-purple-600' : 'border-emerald-600'}`}></div>
            </div>
        )
    }

    return (
        <div className="mx-auto max-w-7xl space-y-6 p-4">

            {isNext ? (
                <>
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <ScreenHeader
                            title="Metas de ahorro"
                            subtitle="Visualiza, planifica y alcanza tus objetivos."
                            showBack
                            icon={<Trophy className="h-6 w-6" strokeWidth={2.25} />}
                            actions={goalsInfoBadge}
                            className="mb-0 flex-1"
                        />
                        <div className="md:mt-1">
                            {goalsTopToolbar}
                        </div>
                    </div>
                </>
            ) : (
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
                            <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl">
                                <Trophy className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            Metas de Ahorro
                            {goalsInfoBadge}
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
                            Visualiza, planifica y alcanza tus sueños financieros. 🎯
                        </p>
                    </div>
                    {goalsTopToolbar}
                </div>
            )}

            {/* Summary Card - Compact & Balanced */}
            <div className={cn(
                "relative group overflow-hidden transition-all duration-500 hover:shadow-2xl border border-white/20 dark:border-white/5 shadow-xl",
                "rounded-3xl p-4 sm:p-5 md:rounded-[2.5rem] md:p-8"
            )}>
                <div className={`absolute inset-0 bg-gradient-to-br ${isNext ? isJointWorld ? 'from-indigo-600 to-indigo-800 opacity-95' : 'from-purple-600 to-purple-800 opacity-95' : 'from-emerald-600 to-teal-800'}`} />
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 mix-blend-overlay" />

                {/* Mobile & Tablet Balanced Layout */}
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 md:hidden">
                    <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-white/70 mb-0.5">
                            <Wallet size={10} className="opacity-70" />
                            <span className="text-[9px] font-black uppercase tracking-[0.2em]">{activeFilter === 'all' ? 'Ahorro Total' : 'Ahorro Seleccionado'}</span>
                        </div>
                        <div className="flex items-baseline gap-2">
                             <h2 className="text-3xl font-black tracking-tight text-white">
                                <PrivacyMask>{formatMoney(totalSaved)}</PrivacyMask>
                            </h2>
                            <span className="text-white/60 text-[10px] font-bold">de {formatMoney(totalTarget)}</span>
                        </div>
                    </div>
                    
                    <div className="w-full sm:w-40 bg-black/20 backdrop-blur-md rounded-xl p-2.5 border border-white/10">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-sm font-black text-white">{totalProgress.toFixed(0)}%</span>
                            <span className="text-[8px] font-black uppercase tracking-widest text-white/50">Meta</span>
                        </div>
                        <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all duration-1000 ease-out bg-white/80`}
                                style={{ width: `${Math.min(totalProgress, 100)}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* Desktop Exclusive Grid (md: and up) */}
                <div className="relative z-10 hidden md:grid grid-cols-3 items-center gap-12">
                    {/* Left: Principal Balance */}
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 text-white/70 mb-1">
                            <Wallet size={12} className="opacity-70" />
                            <span className="text-[10px] font-black uppercase tracking-[0.2em]">{activeFilter === 'all' ? 'Ahorro Total Familiar' : 'Ahorro Seleccionado'}</span>
                        </div>
                        <div className="flex flex-col">
                            <h2 className="text-5xl font-black tracking-tighter text-white drop-shadow-md">
                                <PrivacyMask>{formatMoney(totalSaved)}</PrivacyMask>
                            </h2>
                            <p className="text-white/60 text-xs font-bold uppercase tracking-wider mt-1">
                                de <span className="text-white/90">{formatMoney(totalTarget)}</span>
                            </p>
                        </div>
                    </div>

                    {/* Middle: Visual Progress (Centered on Desktop) */}
                    <div className="flex flex-col items-center justify-center space-y-3 py-2 border-x border-white/10 px-6">
                        <div className="flex items-baseline gap-1">
                            <span className="text-4xl font-black text-white">{totalProgress.toFixed(0)}</span>
                            <span className="text-xl font-bold text-white/60">%</span>
                        </div>
                        <div className="w-full max-w-[200px] bg-white/10 h-2 rounded-full overflow-hidden p-0 relative">
                            <div
                                className={cn(
                                    "h-full rounded-full transition-all duration-[1.5s] ease-out relative overflow-hidden",
                                    isNext ? (isJointWorld ? 'bg-indigo-300' : 'bg-purple-300') : 'bg-emerald-300'
                                )}
                                style={{ width: `${Math.min(totalProgress, 100)}%` }}
                            >
                                <div className="absolute inset-0 bg-white/30 animate-[shimmer_2s_infinite]" />
                            </div>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/40">Progreso Global</span>
                    </div>

                    {/* Right: Remaining Context */}
                    <div className="flex flex-col items-end justify-center space-y-2">
                        <div className="text-right">
                             <p className="text-[11px] font-bold text-white/60 uppercase tracking-wider mb-1">Pendiente por ahorrar</p>
                             <h3 className="text-2xl font-black text-white tracking-tight">
                                <PrivacyMask>{formatMoney(Math.max(0, totalTarget - totalSaved))}</PrivacyMask>
                             </h3>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full border border-white/5">
                            <Target size={12} className="text-white/70" />
                            <span className="text-[10px] font-bold text-white/90">{filteredGoals.length} Metas activas</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Goals Grid */}
            {filteredGoals.length === 0 ? (
                <div className="text-center py-20 bg-white/30 dark:bg-slate-800/30 rounded-[2.5rem] border border-dashed border-emerald-200 dark:border-emerald-900/30 backdrop-blur-md">
                    <div className="mx-auto w-16 h-16 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-6 group-hover:scale-110 transition-transform duration-500">
                        <Target size={32} />
                    </div>
                    <h3 className="text-xl font-black text-gray-900 dark:text-white mb-2 tracking-tight">
                        Aún no tienes metas definidas
                    </h3>
                    <p className="text-gray-500 dark:text-emerald-100/60 mb-8 max-w-sm mx-auto leading-relaxed">
                        ¿Cuál es tu próximo gran sueño? Comienza creando una meta para visualizar tu progreso.
                    </p>
                    <Button
                        onClick={() => {
                            if (!canCreateGoal) { setShowPremiumModal(true); return }
                            setIsModalOpen(true)
                        }}
                        className={`px-8 h-12 rounded-2xl font-bold shadow-xl ${canCreateGoal ? (isNext ? (isJointWorld ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20' : 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-500/20') : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20') : 'bg-gray-100 dark:bg-slate-800 text-gray-400 border border-dashed border-gray-300 dark:border-slate-600'}`}
                    >
                        {canCreateGoal ? 'Comenzar ahora' : <><Lock className="mr-1.5 h-4 w-4 inline" /> Comenzar ahora</>}
                    </Button>
                </div>
            ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredGoals.map((goal) => {
                        const progress = (goal.current_amount / goal.target_amount) * 100
                        const isReached = progress >= 100
                        const isMine = authUser?.id ? goal.user_id === authUser.id : true
                        const isPartner = isJointWorld && !isMine
                        const ownerName = profiles?.find(p => p.id === goal.user_id)?.full_name?.split(' ')[0] || (isMine ? (profile?.full_name?.split(' ')[0] || 'Tú') : 'Pareja')

                        return (
                            <div
                                key={goal.id}
                                className={cn(
                                    "group relative bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl rounded-3xl p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-500/10 border border-slate-200/80 dark:border-white/10 cursor-pointer",
                                    activeMenuId === goal.id ? "z-30" : "z-0"
                                )}
                                onClick={() => fetchGoalDetails(goal)}
                            >
                                {/* Subtle Gradient Glow */}
                                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-teal-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-3xl" />

                                {isReached && (
                                    <div className="absolute top-0 right-0 p-3">
                                        <div className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 p-1.5 rounded-lg animate-bounce shadow-sm">
                                            <Trophy size={16} />
                                        </div>
                                    </div>
                                )}

                                <div className={cn("relative flex justify-between items-start mb-4", activeMenuId === goal.id ? "z-30" : "z-[2]")}>
                                    <div className={cn(
                                        "h-12 w-12 rounded-xl flex items-center justify-center transform transition-transform group-hover:scale-110 duration-500 shadow-sm",
                                        isReached
                                            ? isNext
                                                ? isJointWorld
                                                    ? 'bg-gradient-to-br from-indigo-400 to-indigo-600 text-white shadow-indigo-500/30'
                                                    : 'bg-gradient-to-br from-purple-400 to-purple-600 text-white shadow-purple-500/30'
                                                : 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-emerald-500/30'
                                            : 'bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 text-emerald-600 dark:text-emerald-400'
                                    )}>
                                        {goal.icon || goal.emoji ? (
                                            <span className="text-2xl leading-none">{goal.icon || goal.emoji}</span>
                                        ) : (
                                            <Target size={24} />
                                        )}
                                    </div>

                                    <div className={cn("relative", activeMenuId === goal.id && "z-30")} onClick={e => e.stopPropagation()}>
                                        {isPartner ? (
                                            <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-[10px] font-bold text-slate-500 dark:text-slate-400 select-none">
                                                <Lock size={12} className="text-slate-400" />
                                                <span>Solo lectura</span>
                                            </div>
                                        ) : (
                                            <>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        setActiveMenuId(activeMenuId === goal.id ? null : goal.id)
                                                    }}
                                                >
                                                    <MoreVertical size={16} />
                                                </Button>

                                                {activeMenuId === goal.id && (
                                                    <>
                                                        <div
                                                            className="fixed inset-0 z-40 bg-transparent"
                                                            aria-hidden
                                                            onClick={() => setActiveMenuId(null)}
                                                        />
                                                        <div 
                                                            className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150 origin-top-right ring-1 ring-black/5 dark:ring-white/10" 
                                                            style={{ touchAction: 'manipulation' }}
                                                        >
                                                            <button
                                                                type="button"
                                                                className="w-full text-left px-3 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center gap-3 transition-colors min-h-[40px] cursor-pointer"
                                                                style={{ touchAction: 'manipulation' }}
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    e.preventDefault()
                                                                }}
                                                                onPointerDown={(e) => {
                                                                    e.stopPropagation()
                                                                    e.preventDefault()
                                                                    openEditModal(goal)
                                                                    setActiveMenuId(null)
                                                                }}
                                                            >
                                                                <div className="p-1.5 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center">
                                                                    <Pencil size={13} />
                                                                </div>
                                                                <span>Editar meta</span>
                                                            </button>
                                                            {isJointWorld && goal.world === 'personal' && isMine && (
                                                                <button
                                                                    type="button"
                                                                    className="w-full text-left px-3 py-2.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-xl flex items-center gap-3 transition-colors min-h-[40px] cursor-pointer"
                                                                    style={{ touchAction: 'manipulation' }}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        e.preventDefault()
                                                                    }}
                                                                    onPointerDown={async (e) => {
                                                                        e.stopPropagation()
                                                                        e.preventDefault()
                                                                        if (!isPremium) {
                                                                            setShowPremiumModal(true)
                                                                            setActiveMenuId(null)
                                                                            return
                                                                        }
                                                                        try {
                                                                            const success = await goalService.updateGoal(goal.id, { world: 'joint' })
                                                                            if (success) {
                                                                                toast.success('🎉 ¡Meta ahora es COMPARTIDA!')
                                                                                queryClient.invalidateQueries({ queryKey: ['goals', authUser?.id] })
                                                                                void refetch()
                                                                            }
                                                                        } catch (err) {
                                                                            toast.error('Error al cambiar meta')
                                                                        }
                                                                        setActiveMenuId(null)
                                                                    }}
                                                                >
                                                                    <div className="p-1.5 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center">
                                                                        <ShieldCheck size={13} />
                                                                    </div>
                                                                    <span>Hacer Compartida</span>
                                                                </button>
                                                            )}
                                                            {isJointWorld && goal.world === 'joint' && isMine && (
                                                                <button
                                                                    type="button"
                                                                    className="w-full text-left px-3 py-2.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-xl flex items-center gap-3 transition-colors min-h-[40px] cursor-pointer"
                                                                    style={{ touchAction: 'manipulation' }}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        e.preventDefault()
                                                                    }}
                                                                    onPointerDown={async (e) => {
                                                                        e.stopPropagation()
                                                                        e.preventDefault()
                                                                        if (!isPremium) {
                                                                            setShowPremiumModal(true)
                                                                            setActiveMenuId(null)
                                                                            return
                                                                        }
                                                                        try {
                                                                            const success = await goalService.updateGoal(goal.id, { world: 'personal' })
                                                                            if (success) {
                                                                                toast.success('👤 Meta cambiada a PERSONAL')
                                                                                queryClient.invalidateQueries({ queryKey: ['goals', authUser?.id] })
                                                                                void refetch()
                                                                            }
                                                                        } catch (err) {
                                                                            toast.error('Error al cambiar meta')
                                                                        }
                                                                        setActiveMenuId(null)
                                                                    }}
                                                                >
                                                                    <div className="p-1.5 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center">
                                                                        <ShieldCheck size={13} />
                                                                    </div>
                                                                    <span>Hacer Personal</span>
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                className="w-full text-left px-3 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl flex items-center gap-3 transition-colors min-h-[40px] cursor-pointer"
                                                                style={{ touchAction: 'manipulation' }}
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    e.preventDefault()
                                                                }}
                                                                onPointerDown={(e) => {
                                                                    e.stopPropagation()
                                                                    e.preventDefault()
                                                                    handleDeleteGoal(goal.id)
                                                                    setActiveMenuId(null)
                                                                }}
                                                            >
                                                                <div className="p-1.5 bg-rose-50 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 rounded-lg flex items-center justify-center">
                                                                    <Trash2 size={13} />
                                                                </div>
                                                                <span>Eliminar</span>
                                                            </button>
                                                        </div>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="relative z-[1] space-y-1 mb-4">
                                    <h3 className="text-lg font-black text-gray-900 dark:text-white tracking-tight leading-tight group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1 pr-10">
                                        {goal.name}
                                    </h3>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {isJointWorld && (
                                            <span className={cn(
                                                "px-2 py-0.5 rounded-lg font-black text-[9px] uppercase tracking-tighter border flex items-center gap-1",
                                                isMine
                                                    ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800'
                                                    : 'bg-purple-50 text-purple-600 border-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-800'
                                            )}>
                                                {`👤 ${ownerName}`}
                                            </span>
                                        )}
                                        {isPartner && (
                                            <span className="px-2 py-0.5 rounded-lg font-bold text-[9px] uppercase tracking-tighter border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 flex items-center gap-1">
                                                <Lock size={10} /> Solo lectura
                                            </span>
                                        )}
                                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 w-fit">
                                            <CalendarIcon size={10} className="text-gray-400" />
                                            <span className="text-[9px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                {goal.deadline ? (() => {
                                                    const d = goal.deadline.includes('-') && goal.deadline.length === 10
                                                        ? parseDateLocal(goal.deadline)
                                                        : new Date(goal.deadline)
                                                    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
                                                })() : 'Sin fecha'}
                                            </span>
                                        </div>
                                        {/* Auto-Ahorro Creador */}
                                        {goal.is_auto_save && goal.auto_save_amount && (
                                            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 w-fit">
                                                <Zap size={10} className="text-amber-500 fill-amber-500" />
                                                <span className="text-[9px] font-black tracking-tight">
                                                    {goal.world === 'joint' ? 'Auto Creador:' : 'Auto-Ahorro:'} {getCurrencySymbol(goal.currency as any || 'PEN')} {goal.auto_save_amount.toLocaleString()} ({goal.auto_save_frequency === 'weekly' ? 'Semanal' : goal.auto_save_frequency === 'biweekly' ? 'Quincenal' : `Día ${goal.auto_save_day || 1}`})
                                                </span>
                                            </div>
                                        )}
                                        {/* Auto-Ahorro Pareja */}
                                        {goal.world === 'joint' && goal.partner_is_auto_save && goal.partner_auto_save_amount && (
                                            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800/40 text-indigo-700 dark:text-indigo-300 w-fit">
                                                <Zap size={10} className="text-indigo-500 fill-indigo-500" />
                                                <span className="text-[9px] font-black tracking-tight">
                                                    Auto Pareja: {getCurrencySymbol(goal.currency as any || 'PEN')} {goal.partner_auto_save_amount.toLocaleString()} ({goal.partner_auto_save_frequency === 'weekly' ? 'Semanal' : goal.partner_auto_save_frequency === 'biweekly' ? 'Quincenal' : `Día ${goal.partner_auto_save_day || 1}`})
                                                </span>
                                            </div>
                                        )}
                                        {/* Botón rápido para que la pareja active/configure su auto-ahorro */}
                                        {goal.world === 'joint' && isPartner && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    openPartnerAutoSaveModal(goal)
                                                }}
                                                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-indigo-500/10 to-purple-500/10 hover:from-indigo-500/20 hover:to-purple-500/20 border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-[9px] font-black transition-all cursor-pointer shadow-sm"
                                            >
                                                <Zap size={10} className="text-indigo-500" />
                                                {goal.partner_is_auto_save ? '⚙️ Mi Auto-Ahorro' : '⚡ + Mi Auto-Ahorro'}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="relative z-[1] bg-white/50 dark:bg-black/20 rounded-xl p-3 border border-gray-100 dark:border-white/5 mb-4">
                                    <div className="flex justify-between items-end mb-2">
                                        <div>
                                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Acumulado</p>
                                            <div className={`text-xl font-black tabular-nums tracking-tight ${isReached ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-white'}`}>
                                                <PrivacyMask>{getCurrencySymbol(goal.currency as any || 'PEN')} {goal.current_amount.toLocaleString()}</PrivacyMask>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Objetivo</p>
                                            <div className="text-xs font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/5 px-1.5 py-0.5 rounded text-right">
                                                <PrivacyMask>{getCurrencySymbol(goal.currency as any || 'PEN')} {goal.target_amount.toLocaleString()}</PrivacyMask>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="relative h-2 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden p-0.5">
                                        <div
                                            className={`h-full rounded-full transition-all duration-1000 ease-out shadow-sm relative overflow-hidden ${isReached ? (isNext ? isJointWorld ? 'bg-gradient-to-r from-indigo-400 to-indigo-600' : 'bg-gradient-to-r from-purple-400 to-purple-600' : 'bg-gradient-to-r from-emerald-400 to-emerald-600') : (isNext ? isJointWorld ? 'bg-gradient-to-r from-indigo-500 to-indigo-700' : 'bg-gradient-to-r from-purple-500 to-purple-700' : 'bg-gradient-to-r from-emerald-500 to-teal-500')}`}
                                            style={{ width: `${Math.min(progress, 100)}%` }}
                                        >
                                            <div className="absolute inset-0 bg-white/30 animate-[shimmer_2s_infinite]" />
                                        </div>
                                    </div>

                                    <div className="flex justify-between items-center mt-1.5">
                                        <span className="text-[9px] font-bold text-gray-400">{progress.toFixed(0)}% completado</span>
                                        {isReached && <span className="text-[9px] font-black text-emerald-600 animate-pulse uppercase tracking-wider">¡Lograda!</span>}
                                    </div>
                                </div>

                                <div className="relative z-[1] flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-white/5" onClick={e => e.stopPropagation()}>
                                    {isPartner ? (
                                        <div className="flex-1 h-10 rounded-xl bg-gray-100/80 dark:bg-slate-800/60 border border-gray-200/80 dark:border-slate-700/60 text-gray-500 dark:text-gray-400 font-bold text-xs flex items-center justify-center gap-1.5 select-none">
                                            <Lock size={14} className="text-gray-400 dark:text-gray-500" />
                                            Solo lectura (Meta de {ownerName})
                                        </div>
                                    ) : (
                                        <>
                                            <Button
                                                className={`flex-1 h-10 rounded-xl font-bold text-xs transition-all duration-300 shadow-lg ${isReached
                                                    ? isNext
                                                        ? isJointWorld ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400'
                                                        : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:scale-[1.02] active:scale-95 shadow-none'
                                                    : isNext
                                                        ? isJointWorld ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20' : 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-500/20'
                                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20 hover:shadow-emerald-500/30 hover:scale-[1.02] active:scale-95'
                                                    }`}
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    if (isReached) {
                                                        setCompletedGoal(goal)
                                                        setCelebrationModalOpen(true)
                                                    } else {
                                                        setSelectedGoal(goal)
                                                        setContributionModalOpen(true)
                                                    }
                                                }}
                                            >
                                                {isReached ? 'Celebrar' : <><TrendingUp size={16} className="mr-1.5" /> Sumar</>}
                                            </Button>

                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-10 w-10 rounded-xl border-gray-200 dark:border-slate-700 text-gray-500 hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/10 transition-colors"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    setGoalToWithdraw(goal)
                                                    setWithdrawModalOpen(true)
                                                }}
                                                title="Retirar ahorros"
                                            >
                                                <ArrowRightLeft size={16} />
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )
            }

            {/* Contribution Modal */}
            <Modal
                isOpen={contributionModalOpen}
                onClose={() => setContributionModalOpen(false)}
                title={`💰 Sumar ahorro a "${selectedGoal?.name}"`}
            >
                <form onSubmit={handleAddMoney} className="space-y-6">
                    <div className="text-center py-4 bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-100 dark:border-emerald-900/30">
                        <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1">Progreso Actual</p>
                        <p className="text-3xl font-black text-emerald-900 dark:text-white">
                            {getCurrencySymbol(selectedGoal?.currency as any || 'PEN')} {(selectedGoal?.current_amount || 0).toLocaleString()}
                        </p>
                        <p className="text-sm text-emerald-600 dark:text-emerald-500 font-medium">
                            Objetivo: {getCurrencySymbol(selectedGoal?.currency as any || 'PEN')} {(selectedGoal?.target_amount || 0).toLocaleString()}
                        </p>
                    </div>

                    <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-xl border border-amber-100 dark:border-amber-900/30">
                        <p className="text-xs text-amber-800 dark:text-amber-200 font-medium">
                            💡 Tip: Si necesitas usar este dinero, utiliza la opción <span className="font-bold">"Retirar"</span> en la tarjeta de la meta para devolverlo a tu cuenta.
                        </p>
                    </div>

                    <div className="space-y-6">
                        {/* Account Selector */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1 flex items-center gap-2">
                                <Wallet size={16} className="text-emerald-500" />
                                ¿De qué cuenta reservarás el dinero?
                            </label>
                            <AccountSelector
                                value={sourceAccountId}
                                onChange={setSourceAccountId}
                                scope="mine_or_shared"
                                allowedTypes={['savings', 'debit', 'cash']}
                            />
                            <p className="text-[10px] text-zinc-400 ml-2 font-medium italic">
                                Solo se muestran cuentas de ahorros o débito para garantizar un ahorro real. 🏦
                            </p>
                            {sourceAccountId && (() => {
                                const acc = accounts.find(a => a.id === sourceAccountId)
                                if (!acc) return null
                                const available = getAvailableBalance(acc)
                                return (
                                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 ml-2 font-bold">
                                        Saldo disponible: {getCurrencySymbol(acc.currency as any)} {available.toLocaleString()}
                                    </p>
                                )
                            })()}
                        </div>

                        {/* Amount and Exchange Rate */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1">
                                    Monto a Ahorrar ({getCurrencySymbol(selectedGoal?.currency as any || 'PEN')})
                                </label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={contributionAmount}
                                    onChange={e => setContributionAmount(e.target.value)}
                                    className="text-xl h-12 font-bold border-emerald-200 focus:border-emerald-500 rounded-2xl"
                                    required
                                />
                            </div>

                            {sourceAccountId && selectedGoal && sourceAccountId !== "" &&
                                accounts.find(a => a.id === sourceAccountId)?.currency !== selectedGoal.currency && (
                                    <div className="space-y-2 animate-in slide-in-from-right-4 duration-300">
                                        <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1 flex items-center gap-2">
                                            <ArrowRightLeft size={16} className="text-emerald-500" />
                                            Tipo de cambio (1 {selectedGoal.currency} = ?)
                                        </label>
                                        <Input
                                            type="number"
                                            step="0.0001"
                                            placeholder="Ej: 3.80"
                                            value={manualExchangeRate}
                                            onChange={e => setManualExchangeRate(e.target.value)}
                                            className="text-xl h-12 font-bold border-emerald-200 focus:border-emerald-500 rounded-2xl"
                                            required
                                        />
                                        <p className="text-[10px] text-zinc-400 ml-1 font-medium">
                                            Se descontarán {getCurrencySymbol(accounts.find(a => a.id === sourceAccountId)?.currency as any)} {(parseFloat(contributionAmount || '0') * parseFloat(manualExchangeRate || '0')).toLocaleString()}
                                        </p>
                                    </div>
                                )}
                        </div>

                        <div className="flex items-center gap-2 p-3 bg-zinc-50 dark:bg-white/5 rounded-xl border border-zinc-100 dark:border-white/10">
                            <ShieldCheck size={20} className="text-emerald-500" />
                            <p className="text-[10px] text-zinc-500 leading-tight">
                                Este monto será descontado de tu cuenta real y se registrará como una transacción de ahorro para que no lo gastes en otras cosas. 🔒
                            </p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Button type="button" variant="ghost" onClick={() => setContributionModalOpen(false)} className="flex-1 rounded-2xl">
                            Ahora no
                        </Button>
                        <Button
                            type="submit"
                            isLoading={isSaving}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl shadow-lg shadow-emerald-500/20 font-bold"
                        >
                            ¡Confirmar Ahorro!
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Create/Edit Goal Modal */}
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingGoal ? "Editar Meta" : "Nueva Meta de Ahorro"}>
                <form onSubmit={handleSaveGoal} className="space-y-6">

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1">Nombre de la meta</label>
                            <Input
                                placeholder="Ej. Laptop nueva, Ahorro, Viaje, etc."
                                value={newGoal.name}
                                onChange={e => setNewGoal({ ...newGoal, name: e.target.value })}
                                className="rounded-2xl h-12"
                                required
                            />
                        </div>

                        {/* Selector de Mundo: Personal vs Compartida */}
                        {isJointWorld && (
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1 flex items-center gap-2">
                                    <Target size={16} className="text-emerald-500" />
                                    ¿De quién es esta meta?
                                </label>
                                <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700">
                                    <button
                                        type="button"
                                        onClick={() => setNewGoal({ ...newGoal, world: 'personal' })}
                                        className={`h-10 rounded-xl text-xs font-black transition-all ${newGoal.world === 'personal' ? 'bg-white dark:bg-slate-900 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        👤 Para Mí (Personal)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewGoal({ ...newGoal, world: 'joint' })}
                                        className={`h-10 rounded-xl text-xs font-black transition-all ${newGoal.world === 'joint' ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        👥 Para Ambos (Compartido)
                                    </button>
                                </div>
                                <p className="text-[10px] text-zinc-400 ml-2 italic">
                                    {newGoal.world === 'personal' ? 'Solo aparecerá como tu meta personal.' : 'Aparecerá como un sueño compartido por ambos.'}
                                </p>
                            </div>
                        )}
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-1 space-y-2">
                            <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1">Moneda</label>
                            <select
                                value={newGoal.currency}
                                onChange={e => setNewGoal({ ...newGoal, currency: e.target.value as CurrencyCode })}
                                className="flex h-12 w-full rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                                {userCurrencies.map((opt) => (
                                    <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white font-semibold">{opt.label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2 space-y-2">
                            <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1">Monto Objetivo ({getCurrencySymbol(newGoal.currency)})</label>
                            <Input
                                type="number"
                                placeholder="0.00"
                                step="0.01"
                                value={newGoal.target_amount}
                                onChange={e => setNewGoal({ ...newGoal, target_amount: e.target.value })}
                                className="rounded-2xl h-12"
                                required
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1">Fecha Límite</label>
                        <div className="relative group/date">
                            <CalendarIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within/date:text-emerald-500 transition-colors pointer-events-none" />
                            <Input
                                type="date"
                                value={newGoal.deadline || ''}
                                onChange={e => setNewGoal({ ...newGoal, deadline: e.target.value })}
                                className="rounded-2xl h-12 pl-12 pr-4 bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 focus:ring-emerald-500 appearance-none w-full"
                                required
                                style={{
                                    colorScheme: 'dark'
                                }}
                            />
                            {/* Solo mostramos el placeholder personalizado en móvil para evitar el "cruce" con el formato nativo de escritorio */}
                            {!newGoal.deadline && (
                                <div className="absolute left-12 top-1/2 -translate-y-1/2 text-sm text-gray-400 pointer-events-none md:hidden">
                                    Seleccionar fecha límite...
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Sección: Ahorro Automático Programado */}
                    <div className="p-4 rounded-2xl border border-amber-200/70 dark:border-amber-800/40 bg-gradient-to-br from-amber-500/5 to-amber-500/10 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-amber-500/10 dark:bg-amber-400/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                    <Zap size={18} className="fill-amber-500 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-gray-900 dark:text-white">Ahorro Automático Programado</h4>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Págate a ti primero: debita de tu cuenta en cada ciclo</p>
                                </div>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={newGoal.is_auto_save}
                                    onChange={(e) => setNewGoal({ ...newGoal, is_auto_save: e.target.checked })}
                                    className="sr-only peer"
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-500"></div>
                            </label>
                        </div>

                        {newGoal.is_auto_save && (
                            <div className="space-y-4 pt-2 border-t border-amber-200/40 dark:border-amber-800/30 animate-in fade-in duration-300">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                            Monto por periodo ({getCurrencySymbol(newGoal.currency)})
                                        </label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            placeholder="Ej: 200.00"
                                            value={newGoal.auto_save_amount}
                                            onChange={(e) => setNewGoal({ ...newGoal, auto_save_amount: e.target.value })}
                                            className="rounded-xl h-11 bg-white dark:bg-slate-900 border-amber-200 dark:border-slate-700 font-bold"
                                            required={newGoal.is_auto_save}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                            Día de cobro (1 al 31)
                                        </label>
                                        <Input
                                            type="number"
                                            min="1"
                                            max="31"
                                            placeholder="30"
                                            value={newGoal.auto_save_day}
                                            onChange={(e) => setNewGoal({ ...newGoal, auto_save_day: e.target.value })}
                                            className="rounded-xl h-11 bg-white dark:bg-slate-900 border-amber-200 dark:border-slate-700 font-bold"
                                            required={newGoal.is_auto_save}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                        Frecuencia
                                    </label>
                                    <select
                                        value={newGoal.auto_save_frequency}
                                        onChange={(e) => setNewGoal({ ...newGoal, auto_save_frequency: e.target.value as any })}
                                        className="flex h-11 w-full rounded-xl border border-amber-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                                    >
                                        <option value="monthly">Mensual (Recomendado)</option>
                                        <option value="biweekly">Quincenal (Cada 14 días)</option>
                                        <option value="weekly">Semanal (Cada 7 días)</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                                        <Wallet size={14} className="text-amber-500" />
                                        Cuenta de débito automático
                                    </label>
                                    <AccountSelector
                                        value={newGoal.auto_save_account_id}
                                        onChange={(accId) => setNewGoal({ ...newGoal, auto_save_account_id: accId })}
                                        scope="mine_or_shared"
                                        allowedTypes={['savings', 'debit', 'cash']}
                                    />
                                    <p className="text-[10px] text-gray-400 italic">
                                        De esta cuenta se debitará el monto programado automáticamente al llegar la fecha.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex gap-3 pt-4">
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 rounded-2xl">
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            className={`flex-1 text-white rounded-2xl font-bold shadow-lg ${isNext
                                ? isJointWorld ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20' : 'bg-purple-600 hover:bg-purple-700 shadow-purple-500/20'
                                : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                                }`}
                        >
                            {editingGoal ? 'Guardar Cambios' : 'Crear Meta'}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Partner Auto-Save Modal */}
            <Modal
                isOpen={partnerAutoSaveModalOpen}
                onClose={() => {
                    setPartnerAutoSaveModalOpen(false)
                    setPartnerAutoSaveGoal(null)
                }}
                title={`⚡ Mi Aporte Automático: "${partnerAutoSaveGoal?.name}"`}
            >
                <form onSubmit={handleSavePartnerAutoSave} className="space-y-5">
                    <div className="p-4 rounded-2xl border border-indigo-200/70 dark:border-indigo-800/40 bg-gradient-to-br from-indigo-500/5 to-purple-500/10 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 dark:bg-indigo-400/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                    <Zap size={18} className="fill-indigo-500 text-indigo-500" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-black text-gray-900 dark:text-white">Ahorro en Pareja</h4>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Debita automáticamente de tu cuenta personal</p>
                                </div>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={partnerAutoSaveForm.partner_is_auto_save}
                                    onChange={(e) => setPartnerAutoSaveForm({ ...partnerAutoSaveForm, partner_is_auto_save: e.target.checked })}
                                    className="sr-only peer"
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                            </label>
                        </div>

                        {partnerAutoSaveForm.partner_is_auto_save && (
                            <div className="space-y-4 pt-2 border-t border-indigo-200/40 dark:border-indigo-800/30 animate-in fade-in duration-300">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                            Tu monto a ahorrar ({getCurrencySymbol(partnerAutoSaveGoal?.currency as any || 'PEN')})
                                        </label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            placeholder="Ej: 200.00"
                                            value={partnerAutoSaveForm.partner_auto_save_amount}
                                            onChange={(e) => setPartnerAutoSaveForm({ ...partnerAutoSaveForm, partner_auto_save_amount: e.target.value })}
                                            className="rounded-xl h-11 bg-white dark:bg-slate-900 border-indigo-200 dark:border-slate-700 font-bold"
                                            required={partnerAutoSaveForm.partner_is_auto_save}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                            Día de cobro (1 al 31)
                                        </label>
                                        <Input
                                            type="number"
                                            min="1"
                                            max="31"
                                            placeholder="30"
                                            value={partnerAutoSaveForm.partner_auto_save_day}
                                            onChange={(e) => setPartnerAutoSaveForm({ ...partnerAutoSaveForm, partner_auto_save_day: e.target.value })}
                                            className="rounded-xl h-11 bg-white dark:bg-slate-900 border-indigo-200 dark:border-slate-700 font-bold"
                                            required={partnerAutoSaveForm.partner_is_auto_save}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                        Frecuencia
                                    </label>
                                    <select
                                        value={partnerAutoSaveForm.partner_auto_save_frequency}
                                        onChange={(e) => setPartnerAutoSaveForm({ ...partnerAutoSaveForm, partner_auto_save_frequency: e.target.value as any })}
                                        className="flex h-11 w-full rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="monthly">Mensual (Recomendado)</option>
                                        <option value="biweekly">Quincenal (Cada 14 días)</option>
                                        <option value="weekly">Semanal (Cada 7 días)</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                                        <Wallet size={14} className="text-indigo-500" />
                                        Tu cuenta de débito
                                    </label>
                                    <AccountSelector
                                        value={partnerAutoSaveForm.partner_auto_save_account_id}
                                        onChange={(accId) => setPartnerAutoSaveForm({ ...partnerAutoSaveForm, partner_auto_save_account_id: accId })}
                                        scope="mine_or_shared"
                                        allowedTypes={['savings', 'debit', 'cash']}
                                    />
                                    <p className="text-[10px] text-gray-400 italic">
                                        Se debitará automáticamente de esta cuenta al llegar la fecha programada.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex gap-3 pt-2">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                                setPartnerAutoSaveModalOpen(false)
                                setPartnerAutoSaveGoal(null)
                            }}
                            className="flex-1 rounded-2xl"
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            isLoading={isSavingPartnerAutoSave}
                            className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-lg shadow-indigo-500/20"
                        >
                            Guardar Configuración
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Withdrawal Modal */}
            <GoalWithdrawModal
                isOpen={withdrawModalOpen}
                onClose={() => setWithdrawModalOpen(false)}
                goal={goalToWithdraw}
                onSuccess={() => {
                    refetch()
                    fetchData() // Refresh accounts
                }}
            />

            {/* Celebration Modal */}
            <GoalCelebrationModal
                isOpen={celebrationModalOpen}
                onClose={() => setCelebrationModalOpen(false)}
                goal={completedGoal}
                onWithdraw={() => {
                    if (completedGoal) {
                        setGoalToWithdraw(completedGoal)
                        setWithdrawModalOpen(true)
                    }
                }}
                onExtend={() => {
                    if (completedGoal) {
                        openEditModal(completedGoal)
                    }
                }}
            />

            {/* Goal Details & History Modal */}
            <Modal
                isOpen={detailsModalOpen}
                onClose={() => setDetailsModalOpen(false)}
                title={selectedGoal ? `📊 Detalle: ${selectedGoal.name}` : ''}
            >
                <div className="space-y-6">
                    {selectedGoal && (
                        <>
                            <div className={`p-5 rounded-3xl border ${isNext ? isJointWorld ? 'bg-indigo-50 dark:bg-indigo-900/10 border-indigo-100 dark:border-indigo-900/30' : 'bg-purple-50 dark:bg-purple-900/10 border-purple-100 dark:border-purple-900/30' : 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30'}`}>
                                <div className="flex justify-between items-end mb-4">
                                    <div>
                                        <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${isNext ? isJointWorld ? 'text-indigo-600 dark:text-indigo-400' : 'text-purple-600 dark:text-purple-400' : 'text-emerald-600 dark:text-emerald-400'}`}>Estado del Sueño</p>
                                        <p className={`text-3xl font-black ${isNext ? isJointWorld ? 'text-indigo-900 dark:text-white' : 'text-purple-900 dark:text-white' : 'text-emerald-900 dark:text-white'}`}>
                                            {getCurrencySymbol(selectedGoal.currency as any || 'PEN')} {selectedGoal.current_amount.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className={`text-sm font-bold italic ${isNext ? isJointWorld ? 'text-indigo-600/60' : 'text-purple-600/60' : 'text-emerald-600/60'}`}>
                                            Meta: {getCurrencySymbol(selectedGoal.currency as any || 'PEN')} {selectedGoal.target_amount.toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                                <div className={`h-2 w-full rounded-full overflow-hidden ${isNext ? isJointWorld ? 'bg-indigo-200/50 dark:bg-indigo-900/50' : 'bg-purple-200/50 dark:bg-purple-900/50' : 'bg-emerald-200/50 dark:bg-emerald-900/50'}`}>
                                    <div
                                        className={`h-full rounded-full transition-all duration-1000 ${isNext ? isJointWorld ? 'bg-indigo-500' : 'bg-purple-500' : 'bg-emerald-500'}`}
                                        style={{ width: `${Math.min((selectedGoal.current_amount / selectedGoal.target_amount) * 100, 100)}%` }}
                                    />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-black text-zinc-900 dark:text-white flex items-center gap-2 uppercase tracking-tight">
                                        <History size={16} className="text-emerald-500" />
                                        Historial de Aportes
                                    </h4>
                                    <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 dark:bg-white/5 px-2 py-0.5 rounded-full">
                                        {goalLogs.length} movimientos
                                    </span>
                                </div>

                                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                                    {isLoadingLogs ? (
                                        <div className="py-12 text-center space-y-3">
                                            <div className="animate-spin h-6 w-6 border-2 border-emerald-500 border-t-transparent rounded-full mx-auto" />
                                            <p className="text-xs text-zinc-400 font-medium">Cargando trazabilidad...</p>
                                        </div>
                                    ) : goalLogs.length === 0 ? (
                                        <div className="py-12 text-center bg-zinc-50 dark:bg-white/5 rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800">
                                            <p className="text-xs text-zinc-400 font-medium italic">Aún no has realizado aportes a esta meta.</p>
                                        </div>
                                    ) : (
                                        goalLogs.map(log => (
                                            <div key={log.id} className="group/log p-4 bg-white dark:bg-slate-900 rounded-2xl border border-zinc-100 dark:border-white/5 hover:border-emerald-200 dark:hover:border-emerald-900/50 transition-all">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div>
                                                        <p className="text-sm font-black text-zinc-900 dark:text-white leading-tight">
                                                            {Number(log.amount_goal_currency) > 0 ? '+' : ''} {getCurrencySymbol(selectedGoal.currency as any || 'PEN')} {Number(log.amount_goal_currency).toLocaleString()}
                                                        </p>
                                                        <p className="text-xs text-zinc-400 font-bold flex items-center gap-1 mt-0.5">
                                                            <History size={10} />
                                                            {new Date(log.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-lg uppercase tracking-tighter ${Number(log.amount_goal_currency) > 0 ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400'}`}>
                                                            {Number(log.amount_goal_currency) > 0 ? 'Aporte Confirmado' : 'Retiro'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 mt-3 p-2 bg-zinc-50 dark:bg-white/5 rounded-xl border border-zinc-100/50 dark:border-white/5">
                                                    <div className="p-1.5 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
                                                        {Number(log.amount_goal_currency) > 0 ? (
                                                            <MoveDown size={12} className="text-emerald-500" />
                                                        ) : (
                                                            <ArrowRightLeft size={12} className="text-amber-500" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[10px] text-zinc-500 font-medium truncate">{log.description}</p>
                                                        {log.exchange_rate !== 1 && (
                                                            <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-tight">
                                                                T.C. {log.exchange_rate}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="pt-2 flex flex-col gap-2">
                                {isJointWorld && selectedGoal.world === 'personal' && selectedGoal.user_id !== authUser?.id ? (
                                    <div className="p-3.5 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-xs font-semibold text-center flex items-center justify-center gap-2 select-none">
                                        <Lock size={14} className="text-slate-400" />
                                        Esta meta de ahorro pertenece a tu pareja (Modo solo lectura).
                                    </div>
                                ) : (
                                    <>
                                        <Button
                                            onClick={handleSyncGoal}
                                            variant="outline"
                                            className="w-full rounded-2xl h-12 font-bold border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-white/5"
                                            disabled={isLoadingLogs}
                                        >
                                            <RefreshCw size={18} className={`mr-2 ${isLoadingLogs ? 'animate-spin' : ''}`} />
                                            Recalcular / Sincronizar Saldo
                                        </Button>
                                        <Button
                                            onClick={() => {
                                                setDetailsModalOpen(false)
                                                setContributionModalOpen(true)
                                            }}
                                            className="w-full rounded-2xl h-12 font-bold shadow-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20"
                                        >
                                            <Plus size={18} className="mr-2" />Sumar nuevo ahorro
                                        </Button>
                                    </>
                                )}
                                <Button variant="ghost" onClick={() => setDetailsModalOpen(false)} className="w-full rounded-2xl">
                                    Cerrar detalle
                                </Button>
                            </div>
                        </>
                    )}
                </div>
            </Modal>

            <PremiumModal
                isOpen={showPremiumModal}
                onClose={() => setShowPremiumModal(false)}
            />
        </div >
    )
}
