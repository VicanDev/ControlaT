import { useState, useEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useLocation, Link } from 'react-router-dom'

import { ArrowUpRight, ArrowDownRight, Wallet, TrendingUp, TrendingDown, RefreshCw, AlertCircle, UserPlus, SlidersHorizontal, ChevronRight, Calendar, CreditCard, Sparkles, Zap } from 'lucide-react'
import { ListRow } from '../components/ListRow'
import { StatsCard } from '../../components/dashboard/StatsCard'
import { Button } from '../../components/ui/Button'
import { ExpenseChart } from '../../components/dashboard/ExpenseChart'
import { TrendChart } from '../../components/dashboard/TrendChart'
import { ComparisonChart } from '../../components/dashboard/ComparisonChart'
import { useAccounts } from '../../hooks/useAccounts'
import { HealthScoreCard } from '../../components/dashboard/HealthScoreCard'
import { AchievementsWidget } from '../../components/dashboard/AchievementsWidget'
import { SmartInsights } from '../../components/dashboard/SmartInsights'
import { ProjectionChart } from '../../components/dashboard/ProjectionChart'
import { MoodInsights } from '../../components/dashboard/MoodInsights'
import { SkeletonTransaction } from '../../components/ui/Skeleton'
import { MonthYearPicker } from '../../components/ui/MonthYearPicker'

import { useTransactionsByMonth, useLastPersonalTransactionDate } from '../../hooks/useTransactions'
import { useDebts, useSubscriptions } from '../../hooks/useDebtsAndSubscriptions'
import { formatTimeLocal } from '../../utils/dateParser'

import { format, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { useCurrency, getCurrencySymbol, type CurrencyCode, convertAmount } from '../../context/CurrencyContext'
import { PrivacyMask } from '../../components/ui/PrivacyMask'
import { useProfile } from '../../context/ProfileContext'
import { useAuth } from '../../context/AuthContext'
import { PremiumModal } from '../../components/PremiumModal'
import { InvitationsPanel } from '../../components/jointAccount'
import { useReceivedInvitations, useAccountProfiles, useAccountFamilyIds } from '@/hooks/useJointAccount'
import { useMemberStats } from '@/hooks/useAnalytics'
import { useFinanceOverview } from '@/hooks/useFinanceOverview'
import { AIInsightCard } from '../../components/dashboard/AIInsightCard'
import { GoalWidget } from '../../components/dashboard/GoalWidget'
import { OracleWidget } from '../../components/dashboard/OracleWidget'
import { DashboardCustomizer, DEFAULT_WIDGETS, type WidgetId } from '../../components/dashboard/DashboardCustomizer'
import { PendingPaymentsAlert } from '../../components/dashboard/PendingPaymentsAlert'
import { AgentInsightsPanel } from '../../components/dashboard/AgentInsightsPanel'
import { usePendingPayments } from '../../hooks/usePendingPayments'
import { UpcomingPayments } from '../../components/debts/UpcomingPayments'
import { PushPromptCard } from '../../components/dashboard/PushPromptCard'
import { AccountsCarousel } from '../../components/dashboard/AccountsCarousel'
import { DashboardOnboardingChecklist } from '../../components/dashboard/DashboardOnboardingChecklist'
import { RetentionNudgeCard } from '../../components/dashboard/RetentionNudgeCard'
import { PremiumSuggestionCard, getPremiumSuggestion } from '../../components/dashboard/PremiumSuggestionCard'

import { useIsPWA } from '@/hooks/useIsPWA'
import { DeferredMount } from '../../components/ui/DeferredMount'
import { cn } from '@/lib/utils'
import { useWorld } from '@/context/WorldContext'

import { analyticsService } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import { goalService } from '../../services/goals'
import { WorldSwitchButton } from '@/components/world/WorldSwitchButton'
import { usePlatform } from '@/context/PlatformContext'

export default function VistaGeneralNext() {
    const navigate = useNavigate()
    const location = useLocation()
    const dashboardTabFromNav = (location.state as { dashboardTab?: 'resumen' | 'analisis' | 'control' } | null)?.dashboardTab
    const { format: formatMoney, rates, currency } = useCurrency()
    const { profile, isPremium, isExpertMode, toggleExpertMode, updateProfile } = useProfile()
    const { user } = useAuth()
    const isPWA = useIsPWA()
    const { data: profiles } = useAccountProfiles(profile?.id) // Fetch family profiles
    const { mode, toWorldPath } = useWorld()
    const { hidePremiumLockUi } = usePlatform()

    const isPwaFreeUser = hidePremiumLockUi && !isPremium

    const [activeTab, setActiveTab] = useState<'resumen' | 'analisis' | 'control'>('resumen')
    const [currentDate, setCurrentDate] = useState(new Date())
    const [showPremiumModal, setShowPremiumModal] = useState(false)
    const [showCustomizer, setShowCustomizer] = useState(false)
    const [showMonthPicker, setShowMonthPicker] = useState(false)
    const [personalGoalsCount, setPersonalGoalsCount] = useState(0)
    const [widgets, setWidgets] = useState<WidgetId[]>(() => {
        try {
            const saved = localStorage.getItem('dashboard_widgets_config')
            if (!saved) return DEFAULT_WIDGETS
            const parsed: WidgetId[] = JSON.parse(saved)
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

    const partnerName = profiles?.find(p => p.id !== user?.id)?.full_name
    const activeUserIds = useMemo(() => {
        if (mode === 'personal') return [user?.id].filter(Boolean) as string[]
        if (familyUserIds && familyUserIds.length > 0) return familyUserIds
        return [user?.id].filter(Boolean) as string[]
    }, [mode, user?.id, familyUserIds])

    const { data: serverOverview, isLoading: overviewLoading } = useFinanceOverview(activeUserIds, dateRangeStr.start, dateRangeStr.end, mode)

    const loading = txLoading || debtsLoading || subsLoading || accountsLoading || overviewLoading

    // --- Analytics Sensors ---
    useEffect(() => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.TAB_VIEW, { tab: activeTab, screen: 'dashboard_home' })
    }, [activeTab])

    useEffect(() => {
        if (dashboardTabFromNav === 'resumen' || dashboardTabFromNav === 'analisis' || dashboardTabFromNav === 'control') {
            setActiveTab(dashboardTabFromNav)
            window.history.replaceState({}, document.title)
        }
    }, [dashboardTabFromNav])

    useEffect(() => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.APP_OPEN, { platform: isPWA ? 'pwa' : 'web' })
    }, [isPWA])

    useEffect(() => {
        let cancelled = false

        const loadPersonalGoals = async () => {
            try {
                const goals = await goalService.getGoals()
                if (!cancelled) {
                    setPersonalGoalsCount(goals.filter(goal => goal.user_id === user?.id).length)
                }
            } catch {
                if (!cancelled) setPersonalGoalsCount(0)
            }
        }

        if (user?.id) loadPersonalGoals()

        return () => {
            cancelled = true
        }
    }, [user?.id])

    // --- Utilities ---
    const getGreeting = () => {
        const hour = new Date().getHours()
        if (hour < 12) return { text: 'Buenos días', emoji: '☀️' }
        if (hour < 18) return { text: 'Buenas tardes', emoji: '🌤️' }
        return { text: 'Buenas noches', emoji: '🌙' }
    }

    // Filter transactions based on world AND Selected Month
    // NOTE: The hook already filters by world at the DB level.
    // We do NOT re-filter here to avoid breaking legacy transactions without a world field.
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

    const personalTransactions = useMemo(
        () => filteredTransactions.filter(t => t.user_id === user?.id),
        [filteredTransactions, user?.id]
    )
    const displayFirstName = useMemo(() => {
        const raw = profile?.full_name?.trim() || (user?.user_metadata as { full_name?: string } | undefined)?.full_name?.trim()
        if (!raw) return 'Usuario'
        const first = raw.split(/\s+/)[0]
        if (!first) return 'Usuario'
        return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase()
    }, [profile?.full_name, user?.user_metadata])

    const activationFirstRun = (location.state as { activationFirstRun?: boolean } | undefined)?.activationFirstRun
    const hasEverCreatedTransactions = lastTransactionDate != null || personalTransactions.length > 0
    const isBrandNewAccount = !hasEverCreatedTransactions && accounts.length <= 1 && personalGoalsCount === 0 && debts.length === 0 && subscriptions.length === 0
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

    const personalAccounts = useMemo(
        () => accounts.filter(a => a.user_id === user?.id),
        [accounts, user?.id]
    )

    const personalDebts = useMemo(
        () => debts.filter(d => d.user_id === user?.id),
        [debts, user?.id]
    )

    const personalSubscriptions = useMemo(
        () => subscriptions.filter(s => s.user_id === user?.id),
        [subscriptions, user?.id]
    )

    const onboardingItems = useMemo(() => {
        const items = [
            {
                id: 'transactions',
                title: 'Registra tu primer movimiento',
                description: 'Añade un gasto o ingreso. En 30 segundos tu dashboard tendrá estadísticas, gráficos e insights reales.',
                done: hasEverCreatedTransactions,
                actionLabel: 'Registrar movimiento',
                onClick: () => openQuickTransaction('expense'),
            },
            {
                id: 'accounts',
                title: 'Agrega una cuenta o tarjeta',
                description: 'Conecta tu banco o tarjeta para que el saldo y los movimientos tengan contexto.',
                done: personalAccounts.some(account => account.type !== 'cash') || personalAccounts.length > 1,
                actionLabel: 'Ir a cuentas',
                onClick: () => navigate('/accounts', { state: { openCreateModal: true } }),
            },
            {
                id: 'goals',
                title: 'Crea una meta de ahorro',
                description: 'Un objetivo simple para que la app acompañe tu progreso.',
                done: personalGoalsCount > 0,
                actionLabel: 'Crear meta',
                onClick: () => navigate('/goals', { state: { openCreateModal: true } }),
            },
            {
                id: 'debts',
                title: 'Configura una deuda o préstamo',
                description: 'Si tienes cuotas o préstamos, regístralos para controlar vencimientos.',
                done: personalDebts.length > 0,
                actionLabel: 'Registrar deuda',
                onClick: () => navigate('/debts', { state: { openCreateModal: true } }),
            },
            {
                id: 'subscriptions',
                title: 'Añade un pago recurrente',
                description: 'Netflix, alquiler, internet, etc. Así el panel de compromisos cobra sentido.',
                done: personalSubscriptions.length > 0,
                actionLabel: 'Crear registro',
                onClick: () => navigate('/subscriptions', { state: { openCreateModal: true } }),
            },
        ]
        return items
    }, [navigate, personalAccounts, hasEverCreatedTransactions, personalGoalsCount, personalDebts.length, personalSubscriptions.length])

    const showOnboardingChecklist = useMemo(
        () => onboardingItems.some(item => !item.done),
        [onboardingItems]
    )

    const checklistItems = useMemo(
        () => !hasEverCreatedTransactions ? onboardingItems.slice(0, 3) : onboardingItems,
        [onboardingItems, hasEverCreatedTransactions]
    )
    const showChecklistSection = useMemo(
        () => !isChecklistDismissed && checklistItems.some(item => !item.done),
        [checklistItems, isChecklistDismissed]
    )

    const shouldShowPushPrompt = hasEverCreatedTransactions || personalDebts.length > 0 || personalSubscriptions.length > 0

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

    const isViewingCurrentMonth = useMemo(() => {
        const now = new Date()
        return currentDate.getMonth() === now.getMonth() && currentDate.getFullYear() === now.getFullYear()
    }, [currentDate])

    const premiumSuggestion = useMemo(() => {
        if (isPremium || personalTransactions.length === 0) return null
        return getPremiumSuggestion({
            transactionCountThisMonth: isViewingCurrentMonth ? personalTransactions.length : 0,
            goalsCount: personalGoalsCount,
            subscriptionsCount: personalSubscriptions.length,
            debtsCount: personalDebts.length,
        })
    }, [isPremium, isViewingCurrentMonth, personalTransactions.length, personalGoalsCount, personalSubscriptions.length, personalDebts.length])

    const hasAutoOpenedFirstRun = useRef(false)
    useEffect(() => {
        if (!activationFirstRun || personalTransactions.length > 0 || hasAutoOpenedFirstRun.current) return
        hasAutoOpenedFirstRun.current = true
        window.history.replaceState({}, document.title, location.pathname)
        const t = setTimeout(() => {
            window.dispatchEvent(new CustomEvent('open-transaction-modal', { detail: { defaultType: 'expense', firstRun: true } }))
        }, 600)
        return () => clearTimeout(t)
    }, [activationFirstRun, personalTransactions.length])

    const monthlyTransactions = useMemo(() => {
        const targetMonth = currentDate.getMonth()
        const targetYear = currentDate.getFullYear()

        return filteredTransactions.filter(t => {
            const [y, m] = t.date.split('-').map(Number)
            return (m - 1) === targetMonth && y === targetYear
        })
    }, [filteredTransactions, currentDate])

    const activeDebts = useMemo(() => {
        return debts.filter(d => d.status !== 'paid' && (mode === 'joint' || (d.world || 'personal') === mode))
    }, [debts, mode])
    
    const activeSubs = useMemo(() => {
        return subscriptions.filter(s => (mode === 'joint' || (s.world || 'personal') === mode))
    }, [subscriptions, mode])

    const stats = useMemo(() => {
        const income = serverOverview?.income || 0
        const expense = serverOverview?.expense || 0
        const subsByCurrency: Record<string, number> = {}
        let monthlySubsTarget = 0

        activeSubs
            .filter(s => s.active)
            .forEach(s => {
                const subCurrency = (s.currency || 'PEN') as CurrencyCode
                const val = Number(s.amount)
                if (!subsByCurrency[subCurrency]) subsByCurrency[subCurrency] = 0
                subsByCurrency[subCurrency] += val
                monthlySubsTarget += convertAmount(val, subCurrency, currency, rates)
            })
        monthlySubsTarget = Math.round(monthlySubsTarget * 100) / 100

        const localMulticurrencyData: Record<string, { assets: number; liabilities: number; receivables: number; net_worth: number }> = {}
        
        accounts.filter(a => a.is_active).forEach(acc => {
            const curr = acc.currency || 'PEN'
            if (!localMulticurrencyData[curr]) {
                localMulticurrencyData[curr] = { assets: 0, liabilities: 0, receivables: 0, net_worth: 0 }
            }
            if (acc.type === 'credit') {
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
            const dTotal = Number(d.total_amount || 0)
            const dPaid = Number(d.paid_amount) || 0
            const pendingAmount = dTotal - dPaid

            if (d.type === 'payable') {
                localMulticurrencyData[curr].liabilities += pendingAmount
            } else if (d.type === 'receivable') {
                localMulticurrencyData[curr].receivables += pendingAmount
            }
        })

        Object.keys(localMulticurrencyData).forEach(curr => {
            const md = localMulticurrencyData[curr]
            md.net_worth = (md.assets + md.receivables) - md.liabilities
        })

        const multicurrencyData = Object.keys(localMulticurrencyData).length > 0 ? localMulticurrencyData : {
            [currency]: {
                assets: 0,
                liabilities: 0,
                receivables: 0,
                net_worth: serverOverview?.net_worth || 0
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

    const showRetentionNudge = !isActivationMode && (retentionState.daysSinceLastVisit >= 3 || retentionState.daysSinceLastTx >= 7)
    const showChecklistInResumen = showChecklistSection && !isActivationMode
    const showPushInResumen = shouldShowPushPrompt && !isActivationMode && !showRetentionNudge
    const showPremiumInResumen = !isPwaFreeUser && !isPremium && !!premiumSuggestion && !isActivationMode && !showRetentionNudge
    const recentTxLimit = isPWA ? 3 : 5

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    }

    return (
        <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="space-y-6 pb-20 relative"
        >
            {receivedInvitations && receivedInvitations.length > 0 && (
                <InvitationsPanel />
            )}

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div className="flex-1 flex flex-col min-w-0 gap-1">
                    <div className="min-w-0">
                        <p className="text-[13px] sm:text-sm font-medium text-slate-500 dark:text-slate-400 mb-1 lg:mb-2">
                            {getGreeting().text} {getGreeting().emoji}
                        </p>
                        <h1 className="min-w-0 text-3xl sm:text-5xl lg:text-6xl xl:text-7xl font-[900] leading-[0.95] tracking-[-0.06em] text-slate-800 dark:text-white break-words drop-shadow-sm">
                            {mode === 'joint' ? (
                                <>
                                    ¡Hola,{' '}
                                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-400">
                                        {displayFirstName} {partnerName ? `y ${partnerName.split(' ')[0]}` : ''}!
                                    </span>
                                </>
                            ) : (
                                <>
                                    ¡Hola,{' '}
                                    <span
                                        className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-400"
                                        title={profile?.full_name || (user?.user_metadata as { full_name?: string } | undefined)?.full_name || undefined}
                                    >
                                        {displayFirstName}!
                                    </span>
                                </>
                            )}
                        </h1>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                            <span className="block opacity-80">
                                {mode === 'joint' ? "Vista compartida (todos los miembros)" : "Tu resumen privado de ahorros y gastos"}
                            </span>
                            <span className={cn(
                                "font-black tracking-widest uppercase",
                                mode === 'joint' ? 'text-indigo-600 dark:text-indigo-400' : 'text-primary-600 dark:text-primary-400'
                            )}>
                                {mode === 'joint' ? "COMPARTIDO" : "PERSONAL"}
                            </span>
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2 w-full">
                        <button
                            onClick={() => setShowMonthPicker(!showMonthPicker)}
                            className="flex items-center gap-2 text-sm font-black text-gray-600 dark:text-gray-300 active:scale-95 transition-all w-fit bg-white dark:bg-slate-800 px-4 py-1.5 rounded-2xl shadow-sm border border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-slate-700"
                        >
                            <Calendar size={14} className="text-primary-500" />
                            <span className="capitalize">{format(currentDate, 'MMMM yyyy', { locale: es })}</span>
                            <ChevronRight size={14} className="rotate-90 opacity-40 ml-1" />
                        </button>



                        {/* Pill Switch Modo Práctico vs Experto */}
                        <button
                            type="button"
                            onClick={() => toggleExpertMode(!isExpertMode)}
                            className={cn(
                                "flex items-center gap-1.5 text-xs font-bold active:scale-95 transition-all px-3 py-2 rounded-2xl shadow-sm border",
                                isExpertMode
                                    ? "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300 border-purple-200 dark:border-purple-800/40 hover:bg-purple-100"
                                    : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-100"
                            )}
                            title={isExpertMode ? "Cambiar a Modo Práctico (vista limpia)" : "Cambiar a Modo Experto (todas las herramientas)"}
                        >
                            <span>{isExpertMode ? "⚡ Modo Experto" : "🟢 Modo Práctico"}</span>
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
                {familyUserIds && familyUserIds.length <= 1 && (
                    <div className="mt-1 shrink-0">
                        <WorldSwitchButton />
                    </div>
                )}
            </div>

            {/* Pestañas de Navegación Avanzada (Solo visibles en Modo Experto) */}
            {isExpertMode && (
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
                                    ? 'text-primary-600 dark:text-primary-400'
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
                                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600 dark:bg-primary-400 rounded-full"
                                    />
                                )}
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={() => setShowCustomizer(true)}
                        className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors pb-2 px-2"
                    >
                        <SlidersHorizontal size={12} />
                        <span className="hidden sm:inline">Personalizar</span>
                    </button>
                </div>
            )}

            {activeTab === 'resumen' && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-8"
                >
                    <PendingPaymentsAlert />

                    {isActivationMode && (
                        <motion.div
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="rounded-2xl border border-primary-200/60 dark:border-primary-500/30 bg-gradient-to-br from-primary-50/90 to-indigo-50/80 dark:from-primary-950/40 dark:to-indigo-950/30 p-6 shadow-sm"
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
                                    className="flex-shrink-0 bg-primary-600 hover:bg-primary-700 text-white shadow-md"
                                >
                                    Registrar mi primer movimiento
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {showRetentionNudge && (
                        <RetentionNudgeCard
                            variant={retentionState.daysSinceLastVisit >= 3 ? 'welcome_back' : 'inactive_days'}
                            daysCount={retentionState.daysSinceLastVisit >= 3 ? retentionState.daysSinceLastVisit : retentionState.daysSinceLastTx}
                            onRegister={() => openQuickTransaction('expense')}
                        />
                    )}

                    {showChecklistInResumen && (
                        <DashboardOnboardingChecklist items={checklistItems} onDismiss={handleDismissChecklist} />
                    )}

                    {widgets.includes('stats_grid') && (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                            <div id="dashboard-balance" className="md:col-span-1 xl:col-span-1 overflow-hidden relative min-w-0">
                                <AccountsCarousel
                                    multicurrencyData={stats.multicurrencyData}
                                    accounts={accounts}
                                    loading={accountsLoading || overviewLoading}
                                />
                            </div>

                            <div id="stats-flows" className="md:col-span-1 xl:col-span-2 grid grid-cols-2 gap-2 sm:gap-4 md:gap-6 min-w-0 w-full">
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

                    {!isActivationMode && isPremium && widgets.includes('oracle') && (
                        <DeferredMount timeout={600}>
                            <div id="oracle-widget">
                                <OracleWidget />
                            </div>
                        </DeferredMount>
                    )}

                    {!isActivationMode && !showOnboardingChecklist && widgets.includes('agent_insights') && (
                        <DeferredMount timeout={800}>
                            <div id="agent-insights-panel">
                                <AgentInsightsPanel />
                            </div>
                        </DeferredMount>
                    )}

                    {showPushInResumen && <PushPromptCard />}

                    {showPremiumInResumen && premiumSuggestion && (
                        <PremiumSuggestionCard
                            message={premiumSuggestion.message}
                            benefit={premiumSuggestion.benefit}
                            onUpgrade={() => setShowPremiumModal(true)}
                        />
                    )}

                    {widgets.includes('recent_tx') && (
                        <div id="recent-transactions" className="bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl rounded-3xl border border-white/20 dark:border-slate-700/30 shadow-sm overflow-hidden max-h-[600px] flex flex-col">
                            <div className="p-6 border-b border-gray-100/50 dark:border-slate-700/30 flex items-center justify-between flex-shrink-0">
                                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Transacciones Recientes</h2>
                                <Button
                                    variant="ghost"
                                    onClick={() => navigate('/transactions')}
                                    className="text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20"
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
                                <div className="px-4 pb-4 space-y-3 mt-4">
                                    {filteredTransactions.slice(0, recentTxLimit).map((transaction) => {
                                        const txProfile = profiles?.find((p: any) => p.id === transaction.user_id)
                                        return (
                                            <ListRow
                                                key={transaction.id}
                                                title={transaction.description}
                                                subtitle={
                                                    <span className="flex items-center gap-1.5 break-words">
                                                        {transaction.created_at && (
                                                            <>
                                                                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500">{formatTimeLocal(transaction.created_at)}</span>
                                                                <span>•</span>
                                                            </>
                                                        )}
                                                        {(() => {
                                                            const [y, m, d] = transaction.date.split('-').map(Number)
                                                            const localDate = new Date(y, m - 1, d)
                                                            return format(localDate, "d 'de' MMM", { locale: es })
                                                        })()} •
                                                        {transaction.payment_method === 'cash' ? (
                                                            <Wallet size={10} className="text-emerald-500 shrink-0" />
                                                        ) : (
                                                            <CreditCard size={10} className="text-indigo-500 shrink-0" />
                                                        )}
                                                        <span className="truncate">{transaction.category?.name || 'Varios'}</span>
                                                    </span>
                                                }
                                                amount={
                                                    <div className={`font-bold tracking-tight ${transaction.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                                        {transaction.type === 'income' ? '+' : '-'}
                                                        <span className="text-xs opacity-70 mr-0.5">{getCurrencySymbol((transaction.currency as CurrencyCode) || 'PEN')}</span>
                                                        <PrivacyMask>{Number(transaction.amount).toFixed(2)}</PrivacyMask>
                                                    </div>
                                                }
                                                icon={
                                                    <div className="relative">
                                                        <div className={`h-11 w-11 rounded-2xl flex items-center justify-center ${transaction.type === 'income' ? 'bg-emerald-100/80 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-red-100/80 dark:bg-red-500/10 text-red-600 dark:text-red-400'}`}>
                                                            {transaction.type === 'income' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                                                        </div>
                                                        {mode === 'joint' && txProfile && (
                                                            <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-2 border-white dark:border-slate-800 overflow-hidden bg-gray-200" title={txProfile.full_name}>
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
                                                }
                                            />
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {isPremium &&
                        memberStats &&
                        memberStats.length > 0 &&
                        mode === 'joint' &&
                        widgets.includes('member_stats') && (
                            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden">
                                <h3 className="text-base font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                                    <UserPlus size={18} className="text-primary-500 shrink-0" />
                                    Dinámica familiar
                                </h3>
                                <div className="mb-5">
                                    <div className="h-4 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                                        {memberStats.map((member: { userId: string; userName: string; totalExpenses: number }, index: number) => {
                                            const total = memberStats.reduce((a: number, b: { totalExpenses: number }) => a + b.totalExpenses, 0) || 1
                                            const percent = (member.totalExpenses / total) * 100
                                            const colors = ['bg-primary-500', 'bg-pink-500', 'bg-purple-500']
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
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {memberStats.map((member: { userId: string; userName: string; totalExpenses: number }) => (
                                        <div
                                            key={member.userId}
                                            className="p-4 bg-gray-50 dark:bg-slate-800/50 rounded-2xl border border-gray-100 dark:border-slate-700/50 flex flex-col justify-between"
                                        >
                                            <p className="font-bold text-sm text-gray-900 dark:text-white">
                                                {profiles?.find((p: { id: string }) => p.id === member.userId)?.full_name || member.userName}
                                            </p>
                                            <div className="mt-2 text-lg font-bold text-gray-900 dark:text-white">
                                                {formatMoney(member.totalExpenses)}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                </motion.div>
            )}

            {activeTab === 'analisis' && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-8"
                >
                    <div className="flex justify-end -mt-1 mb-1">
                        <button
                            type="button"
                            onClick={() => navigate('/reports')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                        >
                            Reportes completos
                            <ChevronRight className="opacity-70" size={14} />
                        </button>
                    </div>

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

                    <DeferredMount timeout={600}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {isPremium && <SmartInsights transactions={filteredTransactions} />}
                            {isPremium && widgets.includes('ai_insights') && <AIInsightCard />}
                        </div>
                    </DeferredMount>
                </motion.div>
            )}

            {activeTab === 'control' && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-10"
                >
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
                                        trend={{ value: stats.bankDebtsCount, label: 'tarjetas con cuotas' }}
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
                                    title="Pagos recurrentes (Mes)"
                                    amount={stats.monthlySubs}
                                    breakdown={stats.monthlySubsBreakdown}
                                    icon={RefreshCw}
                                    variant="purple"
                                    trend={{ value: activeSubs.filter(s => s.active).length, label: 'activos' }}
                                />
                            </Link>
                        </div>
                    )}

                    {isExpertMode && <UpcomingPayments />}

                    {isExpertMode && widgets.includes('gamification') && (
                        <div className="space-y-6 pt-2">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                <Sparkles className="text-indigo-500 shrink-0" size={22} />
                                {isPwaFreeUser ? 'Salud y Proyección' : 'Metas, salud y logros'}
                            </h2>
                            <DeferredMount timeout={500}>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                    <div className="space-y-8">
                                        {!isPwaFreeUser && <GoalWidget />}
                                        {!isPwaFreeUser && (
                                            <div id="health-score">
                                                <HealthScoreCard transactions={monthlyTransactions} />
                                            </div>
                                        )}
                                        {isPremium && <MoodInsights />}
                                    </div>
                                    <div className="md:col-span-2 space-y-8">
                                        {!isPwaFreeUser && <AchievementsWidget transactions={filteredTransactions} />}
                                        {!isPwaFreeUser && (
                                            <ProjectionChart
                                                currentBalance={stats.balance}
                                                subscriptions={activeSubs}
                                                history={monthlyTransactions}
                                            />
                                        )}
                                    </div>
                                </div>
                            </DeferredMount>
                        </div>
                    )}

                    {!isExpertMode && (
                        <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-900/10 via-slate-900/40 to-indigo-900/10 border border-purple-500/20 flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center text-2xl flex-shrink-0">
                                    ⚡
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm text-gray-900 dark:text-white">¿Manejando deudas, cuotas o impuestos?</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        Activa el Modo Experto para habilitar Centro Tributario, Calendario y Metas de ahorro.
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => toggleExpertMode(true)}
                                className="flex-shrink-0 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-md active:scale-95"
                            >
                                Activar Modo Experto
                            </button>
                        </div>
                    )}
                </motion.div>
            )}

            <PremiumModal
                isOpen={showPremiumModal}
                onClose={() => setShowPremiumModal(false)}
            />

            <DashboardCustomizer
                isOpen={showCustomizer}
                onClose={() => setShowCustomizer(false)}
                currentWidgets={widgets}
                onUpdateWidgets={handleUpdateWidgets}
                isPwaFreeUser={isPwaFreeUser}
            />
        </motion.div>
    )
}
