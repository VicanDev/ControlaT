import { useState, useEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useLocation, Link } from 'react-router-dom'

import { ArrowUpRight, ArrowDownRight, Wallet, TrendingUp, TrendingDown, RefreshCw, AlertCircle, UserPlus, SlidersHorizontal, ChevronRight, Calendar, CreditCard, Sparkles, HelpCircle, Zap } from 'lucide-react'
import { InfoBadge } from '../components/ui/InfoBadge'
import { StatsCard } from '../components/dashboard/StatsCard'
import { Button } from '../components/ui/Button'
import { ExpenseChart } from '../components/dashboard/ExpenseChart'
import { TrendChart } from '../components/dashboard/TrendChart'
import { ComparisonChart } from '../components/dashboard/ComparisonChart'
import { useAccounts } from '../hooks/useAccounts'
import { HealthScoreCard } from '../components/dashboard/HealthScoreCard'
import { AchievementsWidget } from '../components/dashboard/AchievementsWidget'
import { SmartInsights } from '../components/dashboard/SmartInsights'
import { ProjectionChart } from '../components/dashboard/ProjectionChart'
import { MoodInsights } from '../components/dashboard/MoodInsights'
import { SkeletonTransaction } from '../components/ui/Skeleton'
import { MonthYearPicker } from '../components/ui/MonthYearPicker'

import { useTransactionsByMonth, useLastPersonalTransactionDate } from '../hooks/useTransactions'
import { useDebts, useSubscriptions } from '../hooks/useDebtsAndSubscriptions'
import { formatTimeLocal } from '../utils/dateParser'

import { format, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import { useWorld } from '@/context/WorldContext'
import { useCurrency, getCurrencySymbol, type CurrencyCode, convertAmount } from '../context/CurrencyContext'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { useProfile } from '../context/ProfileContext'
import { useAuth } from '../context/AuthContext'
import { PremiumModal } from '../components/PremiumModal'
import { InvitationsPanel, InviteMemberModal } from '../components/jointAccount'
import { useReceivedInvitations, useAccountProfiles, useAccountFamilyIds } from '@/hooks/useJointAccount'
import { useMemberStats } from '@/hooks/useAnalytics'
import { useFinanceOverview } from '@/hooks/useFinanceOverview'
import { AIInsightCard } from '../components/dashboard/AIInsightCard'
import { GoalWidget } from '../components/dashboard/GoalWidget'
import { OracleWidget } from '../components/dashboard/OracleWidget'
import { DashboardCustomizer, DEFAULT_WIDGETS, type WidgetId } from '../components/dashboard/DashboardCustomizer'
import { PendingPaymentsAlert } from '../components/dashboard/PendingPaymentsAlert'
import { AgentInsightsPanel } from '../components/dashboard/AgentInsightsPanel'
import { usePendingPayments } from '../hooks/usePendingPayments'
import { UpcomingPayments } from '../components/debts/UpcomingPayments'
import { PushPromptCard } from '../components/dashboard/PushPromptCard'
import { AccountsCarousel } from '../components/dashboard/AccountsCarousel'
import { DashboardOnboardingChecklist } from '../components/dashboard/DashboardOnboardingChecklist'
import { RetentionNudgeCard } from '../components/dashboard/RetentionNudgeCard'
import { PremiumSuggestionCard, getPremiumSuggestion } from '../components/dashboard/PremiumSuggestionCard'






import { useIsPWA } from '@/hooks/useIsPWA'
import { DeferredMount } from '../components/ui/DeferredMount'

import { analyticsService } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import { useQueryClient } from '@tanstack/react-query'
import { goalService } from '../services/goals'
import { WorldSwitchButton } from '@/components/world/WorldSwitchButton'
import { PullToRefresh } from '@/components/ui/PullToRefresh'

export default function VistaGeneral() {
    const navigate = useNavigate()
    const { toWorldPath } = useWorld()
    const location = useLocation()
    const queryClient = useQueryClient()
    const { format: formatMoney, rates, currency } = useCurrency()
    const { profile, isPremium, isExpertMode, toggleExpertMode, updateProfile } = useProfile()
    const { user } = useAuth()
    const isPWA = useIsPWA()
    const { data: profiles } = useAccountProfiles(profile?.id) // Fetch family profiles
    const { mode } = useWorld()
    // --- UI/Tab/Filter States ---
    const [activeTab, setActiveTab] = useState<'resumen' | 'analisis' | 'control'>('resumen')
    const [currentDate, setCurrentDate] = useState(new Date())
    const [showPremiumModal, setShowPremiumModal] = useState(false)
    const [showInviteModal, setShowInviteModal] = useState(false)
    const [showCustomizer, setShowCustomizer] = useState(false)
    const [showMonthPicker, setShowMonthPicker] = useState(false)
    const [isManualRefreshing, setIsManualRefreshing] = useState(false)
    const [widgets, setWidgets] = useState<WidgetId[]>(() => {
        try {
            const saved = localStorage.getItem('dashboard_widgets_config')
            if (!saved) return DEFAULT_WIDGETS
            const parsed: WidgetId[] = JSON.parse(saved)
            // Asegurar que nuevos widgets añadidos a DEFAULT_WIDGETS se incluyan
            // aunque el usuario tenga una configuración guardada antigua
            const missing = DEFAULT_WIDGETS.filter(w => !parsed.includes(w))
            return missing.length > 0 ? [...parsed, ...missing] : parsed
        } catch (e) {
            return DEFAULT_WIDGETS
        }
    })

    const handleUpdateWidgets = (newWidgets: WidgetId[]) => {
        setWidgets(newWidgets)
        localStorage.setItem('dashboard_widgets_config', JSON.stringify(newWidgets))
    }

    const openQuickTransaction = (defaultType: 'expense' | 'income' = 'expense') => {
        window.dispatchEvent(new CustomEvent('open-transaction-modal', {
            detail: { defaultType }
        }))
    }

    // --- Core Data Hooks ---
    const { data: receivedInvitations } = useReceivedInvitations()

    const { data: familyUserIds } = useAccountFamilyIds(profile?.id)
    const coMemberUserIdsForStats = useMemo(
        () => (familyUserIds ?? []).filter((id) => id !== profile?.id),
        [familyUserIds, profile?.id]
    )
    const { data: memberStats } = useMemberStats(profile?.id, coMemberUserIdsForStats)
    const { data: transactions = [], isLoading: txLoading } = useTransactionsByMonth(currentDate, mode)
    const { data: lastTransactionDate } = useLastPersonalTransactionDate(user?.id)
    const { accounts, isLoading: accountsLoading } = useAccounts(mode)
    const { data: debts = [], isLoading: debtsLoading } = useDebts(mode)
    const { data: subscriptions = [], isLoading: subsLoading } = useSubscriptions(mode)
    const { count: pendingCount } = usePendingPayments()


    // --- Date Ranges for Server-Side Stats ---
    const dateRangeStr = useMemo(() => {
        const y = currentDate.getFullYear()
        const m = currentDate.getMonth()
        const lastDay = new Date(y, m + 1, 0).getDate()
        const mm = String(m + 1).padStart(2, '0')
        return {
            start: `${y}-${mm}-01`,
            end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`
        }
    }, [currentDate])

    const activeUserIds = useMemo(() => {
        if (mode === 'personal') return [user?.id].filter(Boolean) as string[]
        if (familyUserIds && familyUserIds.length > 0) return familyUserIds
        return [user?.id].filter(Boolean) as string[]
    }, [mode, user?.id, familyUserIds])

    const { data: serverOverview, isLoading: overviewLoading } = useFinanceOverview(activeUserIds, dateRangeStr.start, dateRangeStr.end, mode)

    // DEBUG: Monitor server-side values (removed for production performance)

    const loading = txLoading || debtsLoading || subsLoading || accountsLoading || overviewLoading

    // Refresco manual o automático si cambia el modo
    useEffect(() => {
        // Al cambiar de mundo, nos aseguramos de que el selector de mes se mantenga pero disparar refetch si fuera necesario
    }, [mode])

    // Effect: Load Precise Stats (Income/Expense/Count) - REMOVED (Now handled by useFinanceOverview)


    // --- Analytics Sensors ---
    useEffect(() => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.TAB_VIEW, { tab: activeTab, screen: 'dashboard_home' })
    }, [activeTab])

    useEffect(() => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.APP_OPEN, { platform: isPWA ? 'pwa' : 'web' })
    }, [isPWA])

    const [activeGoalsCount, setActiveGoalsCount] = useState(0)
    useEffect(() => {
        let cancelled = false
        const loadGoals = async () => {
            try {
                const goals = await goalService.getGoals(mode)
                if (!cancelled) {
                    setActiveGoalsCount(
                        mode === 'joint'
                            ? goals.filter(g => g.world === 'joint').length
                            : goals.filter(g => g.user_id === user?.id).length
                    )
                }
            } catch {
                if (!cancelled) setActiveGoalsCount(0)
            }
        }
        if (user?.id) loadGoals()
        return () => {
            cancelled = true
        }
    }, [user?.id, mode])

    // --- Utilities ---
    const getGreeting = () => {
        const hour = new Date().getHours()
        if (hour < 12) return { text: 'Buenos días', emoji: '☀️' }
        if (hour < 18) return { text: 'Buenas tardes', emoji: '🌤️' }
        return { text: 'Buenas noches', emoji: '🌙' }
    }

    // Filter transactions based on world mode AND Selected Month
    // NOTE: The hook useTransactionsByMonth already filters at DB level for the correct world/family.
    // In joint mode, we show everything the hook returns (which is already family-filtered).
    const filteredTransactions = useMemo(() => {
        const seen = new Set<string>()
        const clean = transactions.filter(t => {
            if (!t?.id || seen.has(t.id)) return false
            if (t.mirror_of != null) return false
            seen.add(t.id)
            return true
        })
        return clean.sort((a, b) => {
            const dateCmp = (b.date || '').localeCompare(a.date || '')
            if (dateCmp !== 0) return dateCmp
            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0
            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0
            return timeB - timeA
        })
    }, [transactions])

    const activeTransactions = useMemo(
        () => filteredTransactions.filter(t => mode === 'joint' || t.user_id === user?.id),
        [filteredTransactions, mode, user?.id]
    )

    /** Primer nombre para el saludo: tipografía legible y capitalización suave */
    const displayFirstName = useMemo(() => {
        const raw = profile?.full_name?.trim() || (user?.user_metadata as { full_name?: string } | undefined)?.full_name?.trim()
        if (!raw) return 'Usuario'
        const first = raw.split(/\s+/)[0]
        if (!first) return 'Usuario'
        return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase()
    }, [profile?.full_name, user?.user_metadata])

    const activationFirstRun = (location.state as { activationFirstRun?: boolean } | undefined)?.activationFirstRun

    const activeAccounts = useMemo(
        () => accounts.filter(a => mode === 'joint' || a.user_id === user?.id),
        [accounts, mode, user?.id]
    )

    const activeDebts = useMemo(
        () => debts.filter(d => d.status !== 'paid' && (mode === 'joint' || d.user_id === user?.id)),
        [debts, mode, user?.id]
    )

    const activeSubscriptions = useMemo(
        () => subscriptions.filter(s => mode === 'joint' || s.user_id === user?.id),
        [subscriptions, mode, user?.id]
    )

    const hasEverCreatedTransactions = lastTransactionDate != null || activeTransactions.length > 0
    const isBrandNewAccount = !hasEverCreatedTransactions && activeAccounts.length <= 1 && activeGoalsCount === 0 && activeDebts.length === 0 && activeSubscriptions.length === 0
    const isActivationMode = isBrandNewAccount

    const [localDismissed, setLocalDismissed] = useState<boolean>(() => {
        try {
            return localStorage.getItem(`onboarding_checklist_dismissed_${user?.id}`) === 'true'
        } catch {
            return false
        }
    })

    const isChecklistDismissed = Boolean(profile?.has_seen_onboarding || localDismissed)

    const handleDismissChecklist = () => {
        setLocalDismissed(true)
        try {
            if (user?.id) {
                localStorage.setItem(`onboarding_checklist_dismissed_${user?.id}`, 'true')
            }
            if (updateProfile) {
                updateProfile({ has_seen_onboarding: true })
            }
        } catch (e) {
            console.error(e)
        }
    }

    const onboardingItems = useMemo(() => {
        const p = (singular: string, plural: string) => mode === 'joint' ? plural : singular
        // P1: Tareas decisivas en orden de impacto. La primera es el "aha moment".
        const items = [
            {
                id: 'transactions',
                title: p('Registra tu primer movimiento', 'Registren su primer movimiento'),
                description: p('Añade un gasto o ingreso. En 30 segundos tu dashboard tendrá estadísticas, gráficos e insights reales.', 'Añadan un gasto o ingreso conjunto. En 30 segundos su dashboard tendrá estadísticas reales.'),
                done: hasEverCreatedTransactions,
                actionLabel: p('Registrar movimiento', 'Registrar movimiento'),
                onClick: () => openQuickTransaction('expense'),
            },
            {
                id: 'accounts',
                title: p('Agrega una cuenta o tarjeta', 'Agreguen una cuenta conjunta'),
                description: p('Conecta tu banco o tarjeta para que el saldo y los movimientos tengan contexto.', 'Conecten una cuenta familiar para que el saldo mutuo tenga contexto.'),
                done: activeAccounts.some(account => account.type !== 'cash') || activeAccounts.length > 1,
                actionLabel: p('Ir a cuentas', 'Ir a cuentas'),
                onClick: () => navigate('/accounts', { state: { openCreateModal: true } }),
            },
            {
                id: 'goals',
                title: p('Crea una meta de ahorro', 'Creen una meta de ahorro juntos'),
                description: p('Un objetivo simple para que la app acompañe tu progreso.', 'Un objetivo simple para que la app acompañe su progreso mutuo.'),
                done: activeGoalsCount > 0,
                actionLabel: p('Crear meta', 'Crear meta'),
                onClick: () => navigate('/goals', { state: { openCreateModal: true } }),
            },
            {
                id: 'debts',
                title: p('Configura una deuda o préstamo', 'Registren una deuda o préstamo familiar'),
                description: p('Si tienes cuotas o préstamos, regístralos para controlar vencimientos.', 'Si tienen cuotas o préstamos compartidos, regístrenlos.'),
                done: activeDebts.length > 0,
                actionLabel: p('Registrar deuda', 'Registrar deuda'),
                onClick: () => navigate('/debts', { state: { openCreateModal: true } }),
            },
            {
                id: 'subscriptions',
                title: p('Añade una suscripción', 'Añadan una suscripción compartida'),
                description: p('Netflix, Spotify, etc. Así el panel de compromisos cobra sentido.', 'Netflix, Spotify familiar, etc. Para organizar sus cuentas.'),
                done: activeSubscriptions.length > 0,
                actionLabel: p('Crear suscripción', 'Crear suscripción'),
                onClick: () => navigate('/subscriptions', { state: { openCreateModal: true } }),
            },
        ]
        return items
    }, [navigate, activeAccounts, hasEverCreatedTransactions, activeGoalsCount, activeDebts.length, activeSubscriptions.length, mode])


    const showOnboardingChecklist = useMemo(
        () => onboardingItems.some(item => !item.done),
        [onboardingItems]
    )

    // P1: Con 0 transacciones mostramos solo las 3 tareas decisivas (primer movimiento, cuenta, meta)
    const checklistItems = useMemo(
        () => !hasEverCreatedTransactions ? onboardingItems.slice(0, 3) : onboardingItems,
        [onboardingItems, hasEverCreatedTransactions]
    )
    const showChecklistSection = useMemo(
        () => !isChecklistDismissed && checklistItems.some(item => !item.done),
        [checklistItems, isChecklistDismissed]
    )

    const shouldShowPushPrompt = hasEverCreatedTransactions || activeDebts.length > 0 || activeSubscriptions.length > 0

    const retentionState = useMemo(() => {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const daysSinceLastTx = lastTransactionDate
            ? Math.max(0, differenceInDays(today, new Date(lastTransactionDate + 'T12:00:00')))
            : 0
        const daysSinceLastVisit = profile?.last_seen
            ? Math.max(0, differenceInDays(today, new Date(profile.last_seen)))
            : 0
        return { daysSinceLastTx, daysSinceLastVisit }
    }, [lastTransactionDate, profile?.last_seen])

    // P5 IA orientada a ingresos: sugerencia contextual Premium según uso
    const isViewingCurrentMonth = useMemo(() => {
        const now = new Date()
        return currentDate.getMonth() === now.getMonth() && currentDate.getFullYear() === now.getFullYear()
    }, [currentDate])
    const premiumSuggestion = useMemo(() => {
        if (isPremium || activeTransactions.length === 0) return null
        return getPremiumSuggestion({
            transactionCountThisMonth: isViewingCurrentMonth ? activeTransactions.length : 0,
            goalsCount: activeGoalsCount,
            subscriptionsCount: activeSubscriptions.length,
            debtsCount: activeDebts.length,
        })
    }, [isPremium, isViewingCurrentMonth, activeTransactions.length, activeGoalsCount, activeSubscriptions.length, activeDebts.length])

    // P1: Auto-abrir modal de primera transacción una sola vez cuando viene del onboarding
    const hasAutoOpenedFirstRun = useRef(false)
    useEffect(() => {
        if (!activationFirstRun || activeTransactions.length > 0 || hasAutoOpenedFirstRun.current) return
        hasAutoOpenedFirstRun.current = true
        window.history.replaceState({}, document.title, location.pathname)
        const t = setTimeout(() => {
            window.dispatchEvent(new CustomEvent('open-transaction-modal', { detail: { defaultType: 'expense', firstRun: true } }))
        }, 600)
        return () => clearTimeout(t)
    }, [activationFirstRun, activeTransactions.length])

    // 1. Monthly Filter for Stats & Charts (The "Standard View")
    const monthlyTransactions = useMemo(() => {
        const targetMonth = currentDate.getMonth()
        const targetYear = currentDate.getFullYear()

        return filteredTransactions.filter(t => {
            // Split YYYY-MM-DD string to avoid timezone shifts from new Date()
            const [y, m] = t.date.split('-').map(Number)
            return (m - 1) === targetMonth && y === targetYear
        })
    }, [filteredTransactions, currentDate])

    // Subscriptions filtered by the active world — used in stats AND JSX
    const activeSubs = useMemo(() => subscriptions.filter(s => mode === 'joint' || (s.world || 'personal') === mode), [subscriptions, mode])

    // Recalculate stats based on monthly filtered transactions - NOW SUPREME (From Server)
    const stats = useMemo(() => {
        // Use PRECISE values from Server if available, otherwise fallback to local logic
        // This ensures the numbers MATCH panel by panel because they come from the same RPC
        const income = serverOverview?.income || 0
        const expense = serverOverview?.expense || 0
        // activeSubs is defined outside this memo so it's available in JSX too
        const subsByCurrency: Record<string, number> = {}
        let monthlySubsTarget = 0

        activeSubs
            .filter(s => s.active)
            .forEach(s => {
                const subCurrency = (s.currency || 'PEN') as CurrencyCode
                const val = Number(s.amount)
                if (!subsByCurrency[subCurrency]) subsByCurrency[subCurrency] = 0
                subsByCurrency[subCurrency] += val

                // Conversión a moneda del usuario; redondeo final a 2 decimales
                monthlySubsTarget += convertAmount(val, subCurrency, currency, rates)
            })
        monthlySubsTarget = Math.round(monthlySubsTarget * 100) / 100
        // Multi-currency Segregated Data (Independent Blocks) - CALCULADO LOCALMENTE PARA 100% PRECISIÓN
        const localMulticurrencyData: Record<string, { assets: number; liabilities: number; receivables: number; net_worth: number }> = {}

        // 1. Sumar Cuentas (Activos y Pasivos)
        accounts.filter(a => a.is_active).forEach(acc => {
            const curr = acc.currency || 'PEN'
            if (!localMulticurrencyData[curr]) {
                localMulticurrencyData[curr] = { assets: 0, liabilities: 0, receivables: 0, net_worth: 0 }
            }
            if (acc.type === 'credit') {
                // Las tarjetas de crédito son pasivos
                localMulticurrencyData[curr].liabilities += Number(acc.balance) || 0
            } else {
                localMulticurrencyData[curr].assets += Number(acc.balance) || 0
            }
        })

        // 2. Sumar Deudas y Préstamos (Usar lista unificada activeDebts)
        activeDebts.forEach(d => {
            const curr = d.currency || 'PEN'
            if (!localMulticurrencyData[curr]) {
                localMulticurrencyData[curr] = { assets: 0, liabilities: 0, receivables: 0, net_worth: 0 }
            }
            // total_amount is the correct property name on Debt objects
            const dTotal = Number(d.total_amount || 0)
            const dPaid = Number(d.paid_amount) || 0
            const pendingAmount = dTotal - dPaid

            if (d.type === 'payable') {
                localMulticurrencyData[curr].liabilities += pendingAmount
            } else if (d.type === 'receivable') {
                localMulticurrencyData[curr].receivables += pendingAmount
            }
        })

        // 3. Calcular Patrimonio Neto (Net Worth) por moneda
        Object.keys(localMulticurrencyData).forEach(curr => {
            const md = localMulticurrencyData[curr]
            md.net_worth = (md.assets + md.receivables) - md.liabilities
        })

        const multicurrencyData = Object.keys(localMulticurrencyData).length > 0 ? localMulticurrencyData : {
            [currency]: {
                assets: 0,
                liabilities: 0,
                receivables: 0,
                net_worth: serverOverview?.net_worth || 0 // Fallback
            }
        }

        // Deudas y Préstamos desglose multi-moneda segregado para tarjetas de Control
        const payablesBreakdown: Record<string, number> = {}
        const receivablesBreakdown: Record<string, number> = {}
        const pendingPayables = activeDebts.filter(d => d.type === 'payable' && d.status !== 'paid')
        const pendingReceivables = activeDebts.filter(d => d.type === 'receivable' && d.status !== 'paid')

        pendingPayables.forEach(d => {
            const curr = (d.currency || currency || 'PEN') as CurrencyCode
            const pending = Number(d.total_amount || 0) - (Number(d.paid_amount) || 0)
            if (pending > 0) {
                payablesBreakdown[curr] = (payablesBreakdown[curr] || 0) + pending
            }
        })

        pendingReceivables.forEach(d => {
            const curr = (d.currency || currency || 'PEN') as CurrencyCode
            const pending = Number(d.total_amount || 0) - (Number(d.paid_amount) || 0)
            if (pending > 0) {
                receivablesBreakdown[curr] = (receivablesBreakdown[curr] || 0) + pending
            }
        })

        const calculatedStats = {
            balance: serverOverview?.net_worth || 0,
            multicurrencyData,
            income,
            expense,
            nextPayment: serverOverview?.next_payment || 0,
            bankDebtsCount: activeDebts.filter(d => d.type === 'payable' && (d.is_bank_debt || (d.installment_count ?? 0) > 1)).length,
            monthlySubs: monthlySubsTarget,
            monthlySubsBreakdown: subsByCurrency,
            payablesCount: pendingPayables.length,
            payablesBreakdown,
            receivablesCount: pendingReceivables.length,
            receivablesBreakdown,
            total_payable: Math.round(pendingPayables
                .reduce((acc, d) => {
                    const amount = Number(d.total_amount) - (Number(d.paid_amount) || 0)
                    const fromCurrency = (d.currency || currency) as CurrencyCode
                    return acc + convertAmount(amount, fromCurrency, currency, rates)
                }, 0) * 100) / 100,

            total_receivable: Math.round(pendingReceivables
                .reduce((acc, d) => {
                    const amount = Number(d.total_amount) - (Number(d.paid_amount) || 0)
                    const fromCurrency = (d.currency || currency) as CurrencyCode
                    return acc + convertAmount(amount, fromCurrency, currency, rates)
                }, 0) * 100) / 100
        }

        return calculatedStats
    }, [serverOverview, currency, rates, mode, profile?.id, activeSubs, accounts, debts, user?.id])





    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    }


    // --- MANUAL REFRESH CORE LOGIC ---
    const executeFullRefresh = async () => {
        if (isManualRefreshing) return
        setIsManualRefreshing(true)
        try {
            const targets = [
                ['finance-overview'],
                ['transactions'],
                ['accounts'],
                ['debts'],
                ['subscriptions'],
                ['agent-insights'],
            ] as const
            await Promise.all(targets.map((key) => queryClient.invalidateQueries({ queryKey: key, exact: false, refetchType: 'active' })))
            await Promise.all(targets.map((key) => queryClient.refetchQueries({ queryKey: key, exact: false, type: 'active' })))
        } finally {
            setTimeout(() => setIsManualRefreshing(false), 700)
        }
    }


    return (
        <PullToRefresh onRefresh={executeFullRefresh}>
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="space-y-6 pb-20 relative"
            >


            {/* Invitations Panel */}
            {receivedInvitations && receivedInvitations.length > 0 && (
                <InvitationsPanel />
            )}

            {/* --- LEVEL 1: IDENTITY & META (Compact & Vibrant) --- */}
            <div className="flex items-start justify-between gap-3 mb-6 p-6 sm:p-7 rounded-3xl glass-card-glow border border-slate-200/80 dark:border-white/10 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/5 dark:bg-emerald-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
                {/* Left: Greeting & Date */}
                <div className="flex-1 flex flex-col min-w-0 relative z-10">
                    <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-[0.2em] px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                            {getGreeting().text} {getGreeting().emoji}
                        </span>
                    </div>
                    <div className="flex items-start gap-2 min-w-0">
                        <div className="min-w-0 flex-1">
                            <h1 className="mt-1 min-w-0 text-3xl sm:text-4xl lg:text-5xl font-[900] leading-[1.05] tracking-tight text-slate-900 dark:text-white break-words">
                                {mode === 'joint' ? (
                                    <>
                                        ¡Hola,{' '}
                                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500">
                                            {displayFirstName} {profiles?.find(p => p.id !== user?.id)?.full_name ? `y ${profiles.find(p => p.id !== user?.id)?.full_name.split(' ')[0]}` : ''}!
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        ¡Hola,{' '}
                                        <span
                                            className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500"
                                            title={profile?.full_name || (user?.user_metadata as { full_name?: string } | undefined)?.full_name || undefined}
                                        >
                                            {displayFirstName}!
                                        </span>
                                    </>
                                )}
                            </h1>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-medium flex items-center gap-2">
                                <span>
                                    {mode === 'joint' ? "Vista compartida (todos los miembros)" : "Tu resumen privado de ahorros y gastos"}
                                </span>
                                <span className="text-slate-300 dark:text-slate-600">•</span>
                                <span className={cn(
                                    "font-black tracking-widest uppercase text-[10px] px-2 py-0.5 rounded-md",
                                    mode === 'joint' ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                )}>
                                    {mode === 'joint' ? "MANCOMUNADO" : "PERSONAL"}
                                </span>
                            </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 mt-1 shrink-0">
                            <WorldSwitchButton />
                            <InfoBadge
                                title="Tu Centro de Comando"
                                description="El Dashboard es tu resumen financiero en tiempo real. Aquí convergen tus cuentas, metas y análisis inteligentes."
                                bulletPoints={[
                                    "Vista Personal vs Familiar: Cambia entre tu dinero privado y los fondos compartidos con tu equipo.",
                                    "Salud Financiera: Monitorea tu puntaje basado en hábitos de ahorro y control de deudas.",
                                    "El Oráculo: Deja que la IA analice tus patrones y te dé consejos para optimizar tus gastos.",
                                    "Personalización: Usa el botón de ajustes para reordenar o filtrar los bloques que más te interesan."
                                ]}
                                icon={HelpCircle}
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 mt-4 w-full">
                        <button
                            onClick={() => setShowMonthPicker(!showMonthPicker)}
                            className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all w-fit bg-white/90 dark:bg-slate-800/90 px-4 py-2 rounded-2xl shadow-sm border border-slate-200/80 dark:border-white/10 hover:border-emerald-500/30"
                        >
                            <Calendar size={14} className="text-emerald-500" />
                            <span className="capitalize">{format(currentDate, 'MMMM yyyy', { locale: es })}</span>
                            <ChevronRight size={14} className="rotate-90 opacity-40 ml-1" />
                        </button>

                        {/* Modo Práctico / Experto Mode Pill */}
                        <button
                            type="button"
                            onClick={() => toggleExpertMode(!isExpertMode)}
                            className={cn(
                                "flex items-center gap-1.5 text-xs font-bold px-4 py-2 rounded-2xl shadow-sm border transition-all active:scale-95",
                                isExpertMode
                                    ? "bg-purple-500/10 dark:bg-purple-950/40 border-purple-500/30 text-purple-600 dark:text-purple-300 hover:bg-purple-500/20"
                                    : "bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-500/30 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20"
                            )}
                            title={isExpertMode ? "Cambiar a Modo Práctico" : "Cambiar a Modo Experto"}
                        >
                            <span>{isExpertMode ? '⚡' : '🟢'}</span>
                            <span>{isExpertMode ? 'Modo Experto' : 'Modo Práctico'}</span>
                        </button>


                    </div>

                    <MonthYearPicker
                        isOpen={showMonthPicker}
                        onClose={() => setShowMonthPicker(false)}
                        currentDate={currentDate}
                        onSelect={(date) => {
                            setCurrentDate(date)
                            setShowMonthPicker(false)
                        }}
                    />
                </div>
            </div>

            {/* --- LEVEL 2: NAVIGATION HUB (Compact) --- */}
            {isExpertMode ? (
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800/50 mb-6 pb-2 px-1">
                    <div className="flex items-center gap-8 sm:gap-12">
                        {[
                            { id: 'resumen', label: 'Resumen' },
                            { id: 'analisis', label: 'Análisis' },
                            { id: 'control', label: 'Compromisos', badge: pendingCount > 0 }
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`pb-2 text-[11px] font-bold uppercase tracking-wider transition-all relative ${activeTab === tab.id
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-gray-400'
                                    }`}
                            >
                                {tab.label}
                                {tab.badge && (
                                    <span className="absolute -top-1 -right-2 w-1.5 h-1.5 bg-orange-500 rounded-full" />
                                )}
                                {activeTab === tab.id && (
                                    <motion.div
                                        layoutId="activeTabUnderline"
                                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-full"
                                    />
                                )}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setShowCustomizer(true)}
                            className="flex items-center gap-1 text-[11px] font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors uppercase tracking-wider"
                        >
                            <SlidersHorizontal size={12} />
                            <span>Personalizar</span>
                        </button>
                    </div>
                </div>
            ) : (
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800/50 mb-6 pb-2 px-1">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Vista Rápida
                        </span>
                    </div>
                    <button
                        onClick={() => toggleExpertMode(true)}
                        className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
                    >
                        <span>⚡ Desbloquear Análisis & Compromisos</span>
                    </button>
                </div>
            )}





            {/* TAB CONTENT: RESUMEN */}
            {
                activeTab === 'resumen' && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-8"
                    >
                        {/* High Priority Alerts */}
                        <PendingPaymentsAlert />

                        {/* P1: Activation Hero — un solo CTA cuando aún no hay transacciones */}
                        {isActivationMode && (
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="rounded-2xl border border-blue-200/60 dark:border-blue-500/30 bg-gradient-to-br from-blue-50/90 to-indigo-50/80 dark:from-blue-950/40 dark:to-indigo-950/30 p-6 shadow-sm"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                            <Zap className="text-amber-500" size={20} />
                                            {activationFirstRun
                                                ? 'Acabas de crear tu billetera. Registra tu primer gasto o ingreso.'
                                                : 'Un paso más y tu dashboard cobra vida'}
                                        </h2>
                                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                            En 30 segundos tendrás estadísticas e insights reales.
                                        </p>
                                    </div>
                                    <Button
                                        onClick={() => openQuickTransaction('expense')}
                                        className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white shadow-md"
                                    >
                                        Registrar mi primer movimiento
                                    </Button>
                                </div>
                            </motion.div>
                        )}

                        {/* P4 Retención: nudge si ya tiene transacciones y hace 7+ días sin registrar o 3+ días sin entrar */}
                        {!isActivationMode && (retentionState.daysSinceLastVisit >= 3 || retentionState.daysSinceLastTx >= 7) && (
                            <RetentionNudgeCard
                                variant={retentionState.daysSinceLastVisit >= 3 ? 'welcome_back' : 'inactive_days'}
                                daysCount={retentionState.daysSinceLastVisit >= 3 ? retentionState.daysSinceLastVisit : retentionState.daysSinceLastTx}
                                onRegister={() => openQuickTransaction('expense')}
                            />
                        )}

                        {showChecklistSection && (
                            <DashboardOnboardingChecklist items={checklistItems} onDismiss={handleDismissChecklist} />
                        )}

                        {/* Main Stats Grid with Currency Carousel */}
                        {widgets.includes('stats_grid') && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div id="dashboard-balance" className="md:col-span-1 overflow-hidden relative min-w-0">
                                    <AccountsCarousel
                                        multicurrencyData={stats.multicurrencyData}
                                        accounts={accounts}
                                        loading={accountsLoading || overviewLoading}
                                    />
                                </div>

                                <div id="stats-flows" className="md:col-span-2 grid grid-cols-2 gap-2 sm:gap-4 md:gap-6 min-w-0 w-full">
                                    <Link 
                                        to={toWorldPath('/transactions')} 
                                        state={{ 
                                            type: 'income', 
                                            month: currentDate.getMonth(), 
                                            year: currentDate.getFullYear() 
                                        }}
                                        className="block group no-underline"
                                    >
                                        <StatsCard
                                            title="Ingresos (Mes)"
                                            amount={stats.income}
                                            icon={ArrowUpRight}
                                            variant="income"
                                            compact
                                        />
                                    </Link>
                                    <Link 
                                        to={toWorldPath('/transactions')} 
                                        state={{ 
                                            type: 'expense', 
                                            month: currentDate.getMonth(), 
                                            year: currentDate.getFullYear() 
                                        }}
                                        className="block group no-underline"
                                    >
                                        <StatsCard
                                            title="Gastos (Mes)"
                                            amount={stats.expense}
                                            icon={ArrowDownRight}
                                            variant="expense"
                                            compact
                                        />
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Notificaciones: ofrecerlo cuando ya existe algo que recordar */}
                        {shouldShowPushPrompt && <PushPromptCard />}

                        {/* P5: Sugerencia contextual Premium (solo free, con uso, solo en web) */}
                        {/* 🚫 COMPLIANCE: never shown in PWA/TWA — no upsell in mobile app */}
                        {!isPremium && !isPWA && premiumSuggestion && !isActivationMode && (
                            <PremiumSuggestionCard
                                message={premiumSuggestion.message}
                                benefit={premiumSuggestion.benefit}
                                onUpgrade={() => setShowPremiumModal(true)}
                            />
                        )}


                        {/* Upcoming Payments */}
                        <UpcomingPayments />

                        {/* Recent Transactions List */}
                        {widgets.includes('recent_tx') && (
                            <div id="recent-transactions" className="glass-card-glow rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xl overflow-hidden max-h-[600px] flex flex-col">
                                <div className="p-6 border-b border-slate-200/60 dark:border-white/10 flex items-center justify-between flex-shrink-0">
                                    <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                        Transacciones Recientes
                                    </h2>
                                    <Button
                                        variant="ghost"
                                        onClick={() => navigate('/transactions')}
                                        className="text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 font-bold text-xs"
                                    >
                                        Ver todas
                                    </Button>
                                </div>

                                {loading ? (
                                    <div className="space-y-3 p-4 text-left">
                                        <SkeletonTransaction />
                                        <SkeletonTransaction />
                                        <SkeletonTransaction />
                                    </div>
                                ) : filteredTransactions.length === 0 ? (
                                    <div className="p-12 text-center text-gray-500 dark:text-gray-400">
                                        <p>No hay transacciones aún. Empieza registrando la primera.</p>
                                        <Button
                                            className="mt-4"
                                            onClick={() => openQuickTransaction('expense')}
                                        >
                                            Registrar mi primer movimiento
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100/50 dark:divide-slate-700/50 overflow-y-auto">
                                        {filteredTransactions.slice(0, 5).map((transaction) => {
                                            const txProfile = profiles?.find((p: any) => p.id === transaction.user_id)
                                            return (
                                                <div key={transaction.id} className="p-4 hover:bg-white/40 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between group">
                                                    <div className="flex items-center gap-4">
                                                        <div className="relative">
                                                            <div className={`h-12 w-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 ${transaction.type === 'income'
                                                                ? 'bg-emerald-100/80 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                                : 'bg-red-100/80 dark:bg-red-500/10 text-red-600 dark:text-red-400'
                                                                }`}>
                                                                {transaction.type === 'income' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                                                            </div>
                                                            {mode === 'joint' && txProfile && (
                                                                <div className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full border-2 border-white dark:border-slate-800 overflow-hidden bg-gray-200" title={txProfile.full_name}>
                                                                    {txProfile.avatar_url ? (
                                                                        <img src={txProfile.avatar_url} alt={txProfile.full_name} className="h-full w-full object-cover" />
                                                                    ) : (
                                                                        <div className="h-full w-full flex items-center justify-center text-[8px] font-bold text-gray-600 bg-gray-100">
                                                                            {txProfile.full_name?.charAt(0) || '?'}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-gray-900 dark:text-white tracking-tight">{transaction.description}</p>
                                                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                                                {transaction.created_at && (
                                                                    <>
                                                                        <span className="font-semibold text-gray-400 dark:text-gray-500">{formatTimeLocal(transaction.created_at)}</span>
                                                                        <span> • </span>
                                                                    </>
                                                                )}
                                                                <span>
                                                                    {(() => {
                                                                        const [y, m, d] = transaction.date.split('-').map(Number)
                                                                        const localDate = new Date(y, m - 1, d)
                                                                        return format(localDate, "d 'de' MMMM", { locale: es })
                                                                    })()}
                                                                </span> •
                                                                <span className="inline-flex items-center gap-1 ml-1">
                                                                    {transaction.payment_method === 'cash' ? (
                                                                        <Wallet size={10} className="text-emerald-500" />
                                                                    ) : (
                                                                        <CreditCard size={10} className="text-indigo-500" />
                                                                    )}
                                                                    {transaction.category?.name || ' Sin categoría'}
                                                                </span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className={`font-bold text-lg tracking-tight ${transaction.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                                        {transaction.type === 'income' ? '+' : '-'}
                                                        <span className="text-sm opacity-70 mr-1">{getCurrencySymbol((transaction.currency as CurrencyCode) || 'PEN')}</span>
                                                        <PrivacyMask>{Number(transaction.amount).toFixed(2)}</PrivacyMask>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* The Oracle - deferred para no bloquear primer paint */}
                        {isPremium && widgets.includes('oracle') && (
                            <DeferredMount timeout={600}>
                                <div id="oracle-widget">
                                    <OracleWidget />
                                </div>
                            </DeferredMount>
                        )}

                        {/* Qué revisar hoy (Agentes IA) - Exclusivo de Modo Experto */}
                        {isExpertMode && !showOnboardingChecklist && widgets.includes('agent_insights') && (
                            <DeferredMount timeout={800}>
                                <div id="agent-insights-panel">
                                    <AgentInsightsPanel />
                                </div>
                            </DeferredMount>
                        )}
                    </motion.div>
                )
            }

            {/* TAB CONTENT: ANÁLISIS */}
            {
                activeTab === 'analisis' && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-8"
                    >
                        {/* Charts Section - deferred (Recharts pesado en móvil) */}
                        {widgets.includes('charts') && (
                            <DeferredMount timeout={400}>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8" id="dashboard-charts">
                                    <div className="lg:col-span-2">
                                        <ExpenseChart transactions={monthlyTransactions} />
                                    </div>
                                    <TrendChart transactions={filteredTransactions} />
                                    <ComparisonChart transactions={monthlyTransactions} />
                                </div>
                            </DeferredMount>
                        )}

                        {/* AI Insights and Smart Predictions - deferred */}
                        <DeferredMount timeout={600}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {isPremium && <SmartInsights transactions={filteredTransactions} />}
                                {isPremium && widgets.includes('ai_insights') && <AIInsightCard />}
                            </div>
                        </DeferredMount>
                    </motion.div>
                )
            }

            {/* TAB CONTENT: CONTROL */}
            {
                activeTab === 'control' && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-10"
                    >
                        {/* Financial Commitments */}
                        {widgets.includes('debts_subs') && (
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <Link to={toWorldPath('/debts#payables')} className="block group no-underline">
                                        <StatsCard
                                            title="Deudas por Pagar"
                                            amount={
                                                stats.payablesCount === 0
                                                    ? 'Sin deudas'
                                                    : `${stats.payablesCount} ${stats.payablesCount === 1 ? 'pendiente' : 'pendientes'}`
                                            }
                                            breakdown={stats.payablesBreakdown}
                                            icon={AlertCircle}
                                            variant="amber"
                                        />
                                    </Link>
                                    <Link to={toWorldPath('/debts#payables')} className="block group no-underline">
                                        <StatsCard
                                            title="Próximo Vencimiento"
                                            amount={stats.nextPayment}
                                            icon={CreditCard}
                                            variant="income"
                                            trend={{
                                                value: stats.bankDebtsCount,
                                                label:
                                                    stats.bankDebtsCount === 1
                                                        ? 'tarjeta con cuotas'
                                                        : 'tarjetas con cuotas',
                                            }}
                                        />
                                    </Link>
                                    <Link to={toWorldPath('/debts#receivables')} className="block group no-underline">
                                        <StatsCard
                                            title="Préstamos por Cobrar"
                                            amount={
                                                stats.receivablesCount === 0
                                                    ? 'Sin préstamos'
                                                    : `${stats.receivablesCount} ${stats.receivablesCount === 1 ? 'por cobrar' : 'por cobrar'}`
                                            }
                                            breakdown={stats.receivablesBreakdown}
                                            icon={TrendingUp}
                                            variant="purple"
                                        />
                                    </Link>
                                </div>

                                <Link to={toWorldPath('/subscriptions')} className="block group no-underline">
                                    <StatsCard
                                        title="Suscripciones (Mes)"
                                        amount={stats.monthlySubs}
                                        breakdown={stats.monthlySubsBreakdown}
                                        icon={RefreshCw}
                                        variant="purple"
                                        trend={{
                                            value: activeSubs.filter((s) => s.active).length,
                                            label:
                                                activeSubs.filter((s) => s.active).length === 1 ? 'activa' : 'activas',
                                        }}
                                    />
                                </Link>
                            </div>
                        )}
                    </motion.div>
                )
            }

            {/* Member Stats - Battle of Contributions */}
            {
                isPremium && memberStats && memberStats.length > 0 && mode === 'joint' && widgets.includes('member_stats') && (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden">
                        <h3 className="text-lg font-bold mb-6 text-gray-900 dark:text-white flex items-center gap-2">
                            <UserPlus size={18} className="text-blue-500" />
                            Dinámica Familiar
                        </h3>
                        <div className="mb-6">
                            <div className="h-4 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                                {memberStats.map((member: { userId: string; userName: string; totalExpenses: number }, index: number) => {
                                    const total = memberStats.reduce((a: number, b: { totalExpenses: number }) => a + b.totalExpenses, 0) || 1
                                    const percent = (member.totalExpenses / total) * 100
                                    const colors = ['bg-blue-500', 'bg-pink-500', 'bg-purple-500']
                                    return (
                                        <div
                                            key={member.userId}
                                            style={{ width: `${percent}%` }}
                                            className={`${colors[index % colors.length]} transition-all duration-1000 ease-out`}
                                        />
                                    )
                                })}
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {memberStats.map((member: { userId: string; userName: string; totalExpenses: number }) => (
                                <div key={member.userId} className="p-4 bg-gray-50 dark:bg-slate-800/50 rounded-2xl border border-gray-100 dark:border-slate-700/50 flex flex-col justify-between">
                                    <p className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                                        {profiles?.find((p: any) => p.id === member.userId)?.full_name || member.userName}
                                    </p>
                                    <div className="mt-2 text-lg font-bold text-gray-900 dark:text-white">
                                        {formatMoney(member.totalExpenses)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }

            {/* Gamification & Tools Grid */}
            {
                widgets.includes('gamification') && isPWA && (
                    <div className="space-y-8">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-black text-gray-900 dark:text-white flex items-center gap-2">
                                <Sparkles className="text-indigo-500" size={24} />
                                Herramientas de Crecimiento
                            </h2>
                        </div>

                        <DeferredMount timeout={500}>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                <div className="space-y-8">
                                    <GoalWidget />
                                    <div id="health-score">
                                        <HealthScoreCard transactions={monthlyTransactions} />
                                    </div>
                                    {isPremium && <MoodInsights />}
                                </div>
                                <div className="md:col-span-2 space-y-8">
                                    <AchievementsWidget transactions={filteredTransactions} />
                                    <ProjectionChart
                                        currentBalance={stats.balance}
                                        subscriptions={activeSubs}
                                        history={monthlyTransactions}
                                    />
                                </div>
                            </div>
                        </DeferredMount>
                    </div>
                )
            }




            {/* Promo Modo Experto (si está en Modo Práctico) */}
            {!isExpertMode && (
                <div className="mt-8 p-6 sm:p-8 rounded-[2rem] bg-gradient-to-br from-purple-950/40 via-slate-900/70 to-indigo-950/30 border border-purple-500/20 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl">
                    <div className="flex items-center gap-4 text-left">
                        <div className="w-14 h-14 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-3xl shrink-0">
                            ⚡
                        </div>
                        <div>
                            <h4 className="font-black text-white text-base sm:text-lg">¿Listo para el control financiero total?</h4>
                            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
                                Activa el <strong className="text-purple-400">Modo Experto</strong> para desbloquear Deudas y Préstamos, Impuestos y Comprobantes, Suscripciones, Metas y Proyecciones avanzadas.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => toggleExpertMode(true)}
                        className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-purple-600/30 hover:scale-[1.02] active:scale-95 transition-all shrink-0 whitespace-nowrap"
                    >
                        Activar Modo Experto ⚡
                    </button>
                </div>
            )}

            {/* Invite Member Modal */}
            {
                showInviteModal && (
                    <InviteMemberModal
                        onClose={() => setShowInviteModal(false)}
                    />
                )
            }


            {/* Premium Upgrade Modal */}
            <PremiumModal
                isOpen={showPremiumModal}
                onClose={() => setShowPremiumModal(false)}
            />

            {/* Dashboard Customizer Modal */}
            <DashboardCustomizer
                isOpen={showCustomizer}
                onClose={() => setShowCustomizer(false)}
                currentWidgets={widgets}
                onUpdateWidgets={handleUpdateWidgets}
            />
        </motion.div>
        </PullToRefresh>
    )
}

