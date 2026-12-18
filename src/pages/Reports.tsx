import { useState, useMemo, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, Link } from 'react-router-dom'
import { PieChart, Download, TrendingUp, TrendingDown, FileText, Wallet, Receipt, MoreHorizontal, Users, Lock, PiggyBank } from 'lucide-react'
import { differenceInCalendarDays, endOfDay, format, isValid, parseISO, startOfMonth } from 'date-fns'
import { es } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { exportToExcel } from '../components/dashboard/exportUtils'
import { generatePDFReport } from '../utils/pdfGenerator'
import type { Transaction } from '../types'
import type { CurrencyCode } from '../types'
import { ExpenseChart } from '../components/dashboard/ExpenseChart'
import { useProfile } from '../context/ProfileContext'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { useCurrency, convertAmount, getCurrencySymbol } from '../context/CurrencyContext'
import { TrendChart } from '../components/reports/TrendChart'
import { VampireExpenses } from '../components/reports/VampireExpenses'
import { ReportsDatePresets } from '../components/reports/ReportsDatePresets'
import { ReportsCurrencyFilter } from '../components/reports/ReportsCurrencyFilter'
import { InfoBadge } from '../components/ui/InfoBadge'
import { HelpCircle } from 'lucide-react'
import { useReportsData, DATE_PRESETS, REPORTS_CUSTOM_PRESET_ID } from '../hooks/useReportsData'
import { roundToCent } from '../utils/math'
import { filterTransactionsForFreeExport, getExportFreeTierMessage } from '../utils/exportFreeTier'
import { SkeletonStats, SkeletonReportsChart, SkeletonReportsCategories } from '../components/ui/Skeleton'
import { useAccounts } from '../hooks/useAccounts'
import { isIOS } from '../utils/device'
import { DeferredMount } from '../components/ui/DeferredMount'
import { useWorld } from '@/context/WorldContext'
import { useAccountProfiles } from '@/hooks/useJointAccount'

export default function Reports() {
    const queryClient = useQueryClient()
    const navigate = useNavigate()
    const [presetId, setPresetId] = useState('this_month')
    const [customStartStr, setCustomStartStr] = useState('')
    const [customEndStr, setCustomEndStr] = useState('')
    const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'base'>('base')
    const [showReportsMobileMenu, setShowReportsMobileMenu] = useState(false)
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'partner'>('all')

    const { isPremium, profile } = useProfile()
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const { data: profiles } = useAccountProfiles(profile?.id)

    const myName = profile?.full_name?.split(' ')[0] || 'Tú'
    const partnerProfile = profiles?.find(p => p.id !== profile?.id)
    const partnerName = partnerProfile?.full_name?.split(' ')[0] || 'Pareja'

    const { format: formatMoney, formatExplicit, currency, rates } = useCurrency()
    const { checkMission } = useGamification()

    const handlePresetChange = useCallback((id: string) => {
        setPresetId(id)
        if (id === REPORTS_CUSTOM_PRESET_ID) {
            const t = new Date()
            setCustomStartStr(format(startOfMonth(t), 'yyyy-MM-dd'))
            setCustomEndStr(format(endOfDay(t), 'yyyy-MM-dd'))
        }
    }, [])

    const customRange = useMemo(() => {
        if (presetId !== REPORTS_CUSTOM_PRESET_ID) return null
        const a = parseISO(customStartStr)
        const b = parseISO(customEndStr)
        if (!isValid(a) || !isValid(b)) return null
        return { start: a, end: b }
    }, [presetId, customStartStr, customEndStr])

    const { transactions, prevTransactions, isLoading, dateRange } = useReportsData(presetId, customRange, mode)
    const { accounts } = useAccounts()

    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['reports', presetId, mode] })
            queryClient.invalidateQueries({ queryKey: ['reports-prev', presetId, mode] })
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
    }, [queryClient, presetId, mode])

    // iOS PWA: al volver a visible, invalidar ambas series
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['reports', presetId, mode] })
            queryClient.invalidateQueries({ queryKey: ['reports-prev', presetId, mode] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient, presetId, mode])

    const availableCurrencies = useMemo(() => {
        const set = new Set<CurrencyCode>()
        if (currency) set.add(currency)
        accounts.forEach((a) => { if (a.currency) set.add(a.currency as CurrencyCode) })
        transactions.forEach((t) => { if (t.currency) set.add(t.currency as CurrencyCode) })
        prevTransactions.forEach((t) => { if (t.currency) set.add(t.currency as CurrencyCode) })
        return Array.from(set).sort((a, b) => a.localeCompare(b))
    }, [currency, accounts, transactions, prevTransactions])

    useEffect(() => {
        if (currencyFilter !== 'base' && !availableCurrencies.includes(currencyFilter)) {
            setCurrencyFilter('base')
        }
    }, [availableCurrencies, currencyFilter])

    useEffect(() => {
        checkMission('VISIT_ANALYSIS')
    }, [checkMission])

    const displayCurrency: CurrencyCode =
        currencyFilter === 'base' ? currency : currencyFilter

    const filteredRawTransactions = useMemo(() => {
        if (!isJointWorld || ownerFilter === 'all') return transactions
        if (ownerFilter === 'mine') return transactions.filter(t => t.user_id === profile?.id)
        if (ownerFilter === 'partner') return transactions.filter(t => t.user_id !== profile?.id)
        return transactions
    }, [transactions, isJointWorld, ownerFilter, profile?.id])

    const filteredRawPrevTransactions = useMemo(() => {
        if (!isJointWorld || ownerFilter === 'all') return prevTransactions
        if (ownerFilter === 'mine') return prevTransactions.filter(t => t.user_id === profile?.id)
        if (ownerFilter === 'partner') return prevTransactions.filter(t => t.user_id !== profile?.id)
        return prevTransactions
    }, [prevTransactions, isJointWorld, ownerFilter, profile?.id])

    const processedTransactions = useMemo(() => {
        let txs = filteredRawTransactions
        if (currencyFilter === 'base') {
            return txs.map((t) => ({
                ...t,
                amount: convertAmount(
                    Number(t.amount),
                    (t.currency || 'PEN') as CurrencyCode,
                    currency,
                    rates
                ),
                currency: currency as CurrencyCode,
            }))
        }
        return txs
            .filter((t) => (t.currency || 'PEN') === currencyFilter)
            .map((t) => ({ ...t, amount: Number(t.amount) }))
    }, [filteredRawTransactions, currencyFilter, currency, rates])

    const transactionsExportPayload = useMemo(() => {
        if (isPremium) return processedTransactions
        return filterTransactionsForFreeExport(processedTransactions)
    }, [isPremium, processedTransactions])

    const processedPrevTransactions = useMemo(() => {
        let txs = filteredRawPrevTransactions
        if (currencyFilter === 'base') {
            return txs.map((t) => ({
                ...t,
                amount: convertAmount(
                    Number(t.amount),
                    (t.currency || 'PEN') as CurrencyCode,
                    currency,
                    rates
                ),
                currency: currency as CurrencyCode,
            }))
        }
        return txs
            .filter((t) => (t.currency || 'PEN') === currencyFilter)
            .map((t) => ({ ...t, amount: Number(t.amount) }))
    }, [filteredRawPrevTransactions, currencyFilter, currency, rates])

    // Estadísticas de aportes de pareja (Calculadas sobre todas las transacciones del periodo)
    const coupleContributionStats = useMemo(() => {
        if (!isJointWorld) return null

        let myExpenses = 0
        let partnerExpenses = 0
        let myIncome = 0
        let partnerIncome = 0

        transactions.forEach(t => {
            const amount = convertAmount(
                Number(t.amount),
                (t.currency || 'PEN') as CurrencyCode,
                currency,
                rates
            )
            if (t.type === 'expense') {
                if (t.user_id === profile?.id) myExpenses += amount
                else partnerExpenses += amount
            } else if (t.type === 'income') {
                if (t.user_id === profile?.id) myIncome += amount
                else partnerIncome += amount
            }
        })

        const totalExpenses = myExpenses + partnerExpenses
        const totalIncome = myIncome + partnerIncome

        const myExpensePct = totalExpenses > 0 ? (myExpenses / totalExpenses) * 100 : 0
        const partnerExpensePct = totalExpenses > 0 ? (partnerExpenses / totalExpenses) * 100 : 0

        const myIncomePct = totalIncome > 0 ? (myIncome / totalIncome) * 100 : 0
        const partnerIncomePct = totalIncome > 0 ? (partnerIncome / totalIncome) * 100 : 0

        return {
            myExpenses: roundToCent(myExpenses),
            partnerExpenses: roundToCent(partnerExpenses),
            totalExpenses: roundToCent(totalExpenses),
            myExpensePct: Math.round(myExpensePct),
            partnerExpensePct: Math.round(partnerExpensePct),
            myIncome: roundToCent(myIncome),
            partnerIncome: roundToCent(partnerIncome),
            totalIncome: roundToCent(totalIncome),
            myIncomePct: Math.round(myIncomePct),
            partnerIncomePct: Math.round(partnerIncomePct)
        }
    }, [isJointWorld, transactions, profile?.id, currency, rates])

    const formatForReport = (amount: number) =>
        displayCurrency === currency
            ? formatMoney(amount)
            : formatExplicit(amount, displayCurrency)

    const metrics = useMemo(() => {
        if (!processedTransactions.length && !processedPrevTransactions.length)
            return null

        const calculateTotals = (txs: Transaction[]) => {
            const expense = roundToCent(
                txs
                    .filter((t) => t.type === 'expense')
                    .reduce((acc, curr) => acc + Number(curr.amount), 0)
            )
            const income = roundToCent(
                txs
                    .filter((t) => t.type === 'income')
                    .reduce((acc, curr) => acc + Number(curr.amount), 0)
            )
            return { expense, income, balance: roundToCent(income - expense) }
        }

        const current = calculateTotals(processedTransactions)
        const prev = calculateTotals(processedPrevTransactions)

        const getGrowth = (curr: number, pre: number) => {
            if (pre === 0) return curr > 0 ? 100 : 0
            return ((curr - pre) / pre) * 100
        }

        const savingsRate = current.income > 0 ? ((current.income - current.expense) / current.income) * 100 : null

        const categoryBuckets: Record<string, { name: string; amount: number }> = {}
        processedTransactions
            .filter((t) => t.type === 'expense')
            .forEach((t) => {
                const categoryKey = t.category_id || '__uncategorized__'
                const catName = t.category?.name || 'Sin categoría'
                if (!categoryBuckets[categoryKey]) {
                    categoryBuckets[categoryKey] = { name: catName, amount: 0 }
                }
                categoryBuckets[categoryKey].amount = roundToCent(
                    categoryBuckets[categoryKey].amount + Number(t.amount),
                )
            })

        const topCategories = Object.entries(categoryBuckets)
            .map(([categoryKey, v]) => ({ categoryKey, name: v.name, amount: v.amount }))
            .sort((a, b) => b.amount - a.amount)

        return {
            current,
            prev,
            growth: {
                expense: getGrowth(current.expense, prev.expense),
                income: getGrowth(current.income, prev.income),
            },
            savingsRate,
            topCategories,
        }
    }, [processedTransactions, processedPrevTransactions])

    const renderTrend = (percent: number, isBadIfPositive: boolean) => {
        if (!metrics) return null
        const isGood = isBadIfPositive ? percent < 0 : percent > 0
        const colorClass = isGood ? 'text-emerald-500' : 'text-red-500'
        return (
            <div
                className={`flex items-center text-xs font-bold ${colorClass} mt-1`}
            >
                {percent > 0 ? (
                    <TrendingUp size={14} className="mr-1" />
                ) : (
                    <TrendingDown size={14} className="mr-1" />
                )}
                <span>{Math.abs(percent).toFixed(1)}% vs periodo anterior</span>
            </div>
        )
    }

    const exportTitle = useMemo(() => {
        if (!isJointWorld) return profile?.full_name?.split(' ')[0] || 'Usuario'
        if (ownerFilter === 'all') return `Hogar (${myName} y ${partnerName})`
        if (ownerFilter === 'partner') return partnerName
        return myName
    }, [isJointWorld, ownerFilter, myName, partnerName, profile?.full_name])

    const handleExcelExport = async () => {
        await exportToExcel(transactionsExportPayload, displayCurrency, true)
        checkMission('EXPORT_EXCEL')
    }

    const handlePdfExport = () => {
        generatePDFReport(transactionsExportPayload, getCurrencySymbol(displayCurrency), exportTitle, true)
        checkMission('EXPORT_PDF')
    }

    const customDaySpan = useMemo(() => {
        if (presetId !== REPORTS_CUSTOM_PRESET_ID || !customRange) return null
        return differenceInCalendarDays(endOfDay(customRange.end), endOfDay(customRange.start)) + 1
    }, [presetId, customRange])

    const trendView: 'daily' | 'monthly' =
        presetId === 'this_month' || presetId === 'last_month'
            ? 'daily'
            : presetId === REPORTS_CUSTOM_PRESET_ID && customDaySpan !== null
              ? customDaySpan <= 62
                  ? 'daily'
                  : 'monthly'
              : 'monthly'

    const presetLabel =
        presetId === REPORTS_CUSTOM_PRESET_ID
            ? 'Personalizado'
            : DATE_PRESETS.find((p) => p.id === presetId)?.label ?? 'Este mes'

    const accountExpenseTotals = useMemo(() => {
        const m = new Map<string, { name: string; amount: number }>()
        for (const t of processedTransactions) {
            if (t.type !== 'expense') continue
            const id = t.account_id || '__none__'
            const name = t.account?.name || 'Sin cuenta'
            const add = Number(t.amount)
            const cur = m.get(id)
            if (cur) m.set(id, { name: cur.name, amount: roundToCent(cur.amount + add) })
            else m.set(id, { name, amount: roundToCent(add) })
        }
        return [...m.entries()].sort((a, b) => b[1].amount - a[1].amount)
    }, [processedTransactions])

    const goToTransactionsFromReports = useCallback(
        (opts: { categoryKey?: string; accountId?: string }) => {
            navigate('/transactions', {
                state: {
                    fromReports: {
                        dateStart: format(dateRange.start, 'yyyy-MM-dd'),
                        dateEnd: format(dateRange.end, 'yyyy-MM-dd'),
                        expenseOnly: true as const,
                        ...(opts.categoryKey != null ? { categoryKey: opts.categoryKey } : {}),
                        ...(opts.accountId != null ? { accountId: opts.accountId } : {}),
                    },
                },
            })
        },
        [navigate, dateRange.start, dateRange.end],
    )

    return (
        <div className="space-y-6 pb-24">
            <Modal
                isOpen={showReportsMobileMenu}
                onClose={() => setShowReportsMobileMenu(false)}
                title="Exportar y ayuda"
            >
                <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 gap-3">
                        <Button
                            onClick={() => {
                                handlePdfExport()
                                setShowReportsMobileMenu(false)
                            }}
                            variant="outline"
                            className="flex flex-col gap-2 h-auto py-4 text-red-600 border-red-200 bg-red-50 dark:bg-red-900/10"
                        >
                            <FileText size={24} />
                            <span>PDF</span>
                        </Button>
                        <Button
                            onClick={() => {
                                void handleExcelExport()
                                setShowReportsMobileMenu(false)
                            }}
                            variant="outline"
                            className="flex flex-col gap-2 h-auto py-4 text-green-600 border-green-200 bg-green-50 dark:bg-green-900/10"
                        >
                            <Download size={24} />
                            <span>Excel</span>
                        </Button>
                    </div>
                    {!isPremium && (
                        <p className="text-[11px] leading-snug text-gray-500 dark:text-gray-400">
                            {getExportFreeTierMessage()}
                        </p>
                    )}
                    <div className="flex justify-center border-t border-gray-100 dark:border-slate-800 pt-3">
                        <InfoBadge
                            title="Auditoría Financiera 360°"
                            description="Análisis profundo y visual de tu comportamiento financiero para detectar ahorros ocultos."
                            bulletPoints={[
                                'Comparativas Temporales: Entiende cuánto crecieron tus gastos vs el periodo anterior.',
                                'Gastos Hormiga: Identifica suscripciones y pequeños gastos que desangran tu billetera.',
                                'Análisis de Tendencias: Visualiza la evolución diaria y mensual de tu dinero.',
                                'Filtro Multimoneda: Ve todo en tu moneda o solo gastos en una divisa específica.',
                            ]}
                            icon={HelpCircle}
                        />
                    </div>
                </div>
            </Modal>

            <div className="flex flex-col gap-4">
                <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex flex-wrap items-center gap-2">
                            <PieChart className="text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>Auditoría 360°</span>
                            <span className="hidden md:inline-flex items-center">
                                <InfoBadge
                                    title="Auditoría Financiera 360°"
                                    description="Análisis profundo y visual de tu comportamiento financiero para detectar ahorros ocultos."
                                    bulletPoints={[
                                        'Comparativas Temporales: Entiende cuánto crecieron tus gastos vs el periodo anterior.',
                                        'Gastos Hormiga: Identifica suscripciones y pequeños gastos que desangran tu billetera.',
                                        'Análisis de Tendencias: Visualiza la evolución diaria y mensual de tu dinero.',
                                        'Filtro Multimoneda: Ve todo en tu moneda o solo gastos en una divisa específica.',
                                    ]}
                                    icon={HelpCircle}
                                    className="mt-1"
                                />
                            </span>
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400">
                            Análisis profundo de tus finanzas.
                        </p>
                    </div>
                    <div className="flex flex-shrink-0 flex-col items-end gap-1.5 max-w-full sm:max-w-md">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <div className="md:hidden">
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setShowReportsMobileMenu(true)}
                                    className="bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 rounded-xl"
                                    aria-label="Más opciones de reportes"
                                >
                                    <MoreHorizontal size={20} />
                                </Button>
                            </div>
                            <div className="hidden md:flex flex-wrap gap-2 justify-end">
                                <Button
                                    onClick={handlePdfExport}
                                    variant="outline"
                                    className="gap-2 text-red-600 border-red-200 dark:border-red-900/50"
                                    title="Exportar PDF"
                                >
                                    <FileText size={18} />
                                    <span>PDF</span>
                                </Button>
                                <Button
                                    onClick={handleExcelExport}
                                    variant="outline"
                                    className="gap-2 text-green-600 border-green-200 dark:border-green-900/50"
                                    title="Exportar Excel"
                                >
                                    <Download size={18} />
                                    <span>Excel</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col gap-4">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                        <ReportsDatePresets value={presetId} onChange={handlePresetChange} showCustom />
                        
                        {/* Selector de Titularidad (Solo en Modo Mancomunado) */}
                        {isJointWorld && (
                            <div className="flex items-center bg-gray-100/80 dark:bg-slate-800/80 p-0.5 md:p-1 rounded-xl gap-1 shrink-0 self-start md:self-auto">
                                <button
                                    type="button"
                                    onClick={() => setOwnerFilter('all')}
                                    className={cn(
                                        "h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                        ownerFilter === 'all'
                                            ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm ring-1 ring-black/5"
                                            : "text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                                    )}
                                >
                                    TODOS
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setOwnerFilter('mine')}
                                    className={cn(
                                        "h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                        ownerFilter === 'mine'
                                            ? "bg-blue-600 text-white shadow-sm"
                                            : "text-blue-500 dark:text-blue-400 hover:bg-blue-50/50"
                                    )}
                                >
                                    {myName}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setOwnerFilter('partner')}
                                    className={cn(
                                        "h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                        ownerFilter === 'partner'
                                            ? "bg-purple-600 text-white shadow-sm"
                                            : "text-purple-600 dark:text-purple-400 hover:bg-purple-50/50"
                                    )}
                                >
                                    {partnerName}
                                </button>
                            </div>
                        )}
                    </div>

                    {presetId === REPORTS_CUSTOM_PRESET_ID && (
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2 border-t border-gray-100 dark:border-slate-800">
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300">
                                <span className="w-12 shrink-0">Desde</span>
                                <input
                                    type="date"
                                    value={customStartStr}
                                    onChange={(e) => setCustomStartStr(e.target.value)}
                                    className="rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm text-gray-900 dark:text-white"
                                />
                            </label>
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300">
                                <span className="w-12 shrink-0">Hasta</span>
                                <input
                                    type="date"
                                    value={customEndStr}
                                    onChange={(e) => setCustomEndStr(e.target.value)}
                                    className="rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm text-gray-900 dark:text-white"
                                />
                            </label>
                        </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-300 order-2 sm:order-1 text-center sm:text-left">
                            {presetLabel} ·{' '}
                            {format(dateRange.start, 'd MMM', { locale: es })} –{' '}
                            {format(dateRange.end, 'd MMM yyyy', { locale: es })}
                        </span>
                        <div className="flex flex-wrap items-center justify-center gap-3 order-1 sm:order-2">
                            <ReportsCurrencyFilter
                                value={currencyFilter}
                                onChange={setCurrencyFilter}
                                baseCurrency={currency}
                                availableCurrencies={availableCurrencies}
                            />
                        </div>
                        <div className="hidden sm:block" aria-hidden />
                    </div>
                </div>

                {/* Banner de Contexto Mancomunado */}
                {isJointWorld && (
                    <div className={cn(
                        "p-3 rounded-2xl border flex items-center justify-between text-xs font-medium",
                        ownerFilter === 'all'
                            ? "bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200/50 dark:border-indigo-800/40 text-indigo-700 dark:text-indigo-300"
                            : ownerFilter === 'partner'
                            ? "bg-purple-50/70 dark:bg-purple-950/30 border-purple-200/50 dark:border-purple-800/40 text-purple-700 dark:text-purple-300"
                            : "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200/50 dark:border-blue-800/40 text-blue-700 dark:text-blue-300"
                    )}>
                        <div className="flex items-center gap-2">
                            {ownerFilter === 'all' && <Users size={16} />}
                            {ownerFilter === 'partner' && <Lock size={16} />}
                            {ownerFilter === 'mine' && <Wallet size={16} />}
                            <span>
                                {ownerFilter === 'all' && `👥 Auditoría Consolidada del Hogar (${myName} + ${partnerName})`}
                                {ownerFilter === 'partner' && `🔒 Análisis de los movimientos de ${partnerName} (Modo consulta / Solo lectura)`}
                                {ownerFilter === 'mine' && `👤 Análisis exclusivo de tus finanzas personales (${myName})`}
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {!isLoading && processedTransactions.length === 0 && (
                <div className="p-5 rounded-2xl border border-dashed border-blue-200 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-900/10">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                        Aún no hay movimientos en este periodo
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-3">
                        Registra gastos o ingresos para ver el análisis aquí.
                    </p>
                    <Link
                        to="/transactions"
                        className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                        <Receipt size={16} />
                        Ir a movimientos
                    </Link>
                </div>
            )}

            {/* Widget de Distribución y Aportes del Hogar (Cuando se mira el consolidado total en pareja) */}
            {isJointWorld && ownerFilter === 'all' && coupleContributionStats && coupleContributionStats.totalExpenses > 0 && (
                <div className="p-5 bg-gradient-to-br from-indigo-50/70 via-purple-50/40 to-white dark:from-slate-900 dark:via-indigo-950/20 dark:to-slate-900 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                            <span className="p-2 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 rounded-xl">
                                <Users size={18} />
                            </span>
                            <div>
                                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                                    Distribución de Gastos del Hogar
                                </h3>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    Total consolidado: <strong className="text-gray-900 dark:text-white">{formatForReport(coupleContributionStats.totalExpenses)}</strong>
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold px-2.5 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-lg">
                                👤 {myName}: {coupleContributionStats.myExpensePct}%
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-lg">
                                👤 {partnerName}: {coupleContributionStats.partnerExpensePct}%
                            </span>
                        </div>
                    </div>

                    {/* Barra de progreso combinada */}
                    <div className="w-full h-2.5 bg-gray-200 dark:bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                        <div
                            style={{ width: `${coupleContributionStats.myExpensePct}%` }}
                            className="bg-blue-600 h-full transition-all duration-500"
                            title={`${myName}: ${formatForReport(coupleContributionStats.myExpenses)} (${coupleContributionStats.myExpensePct}%)`}
                        />
                        <div
                            style={{ width: `${coupleContributionStats.partnerExpensePct}%` }}
                            className="bg-purple-600 h-full transition-all duration-500"
                            title={`${partnerName}: ${formatForReport(coupleContributionStats.partnerExpenses)} (${coupleContributionStats.partnerExpensePct}%)`}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-indigo-100 dark:border-indigo-900/30">
                        <div className="p-3 bg-white/80 dark:bg-slate-800/60 rounded-xl border border-blue-100 dark:border-blue-900/30">
                            <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                                👤 {myName}
                            </p>
                            <p className="text-base font-black text-gray-900 dark:text-white mt-0.5">
                                {formatForReport(coupleContributionStats.myExpenses)}
                            </p>
                            <p className="text-[10px] text-gray-400">
                                {coupleContributionStats.myExpensePct}% del gasto total
                            </p>
                        </div>
                        <div className="p-3 bg-white/80 dark:bg-slate-800/60 rounded-xl border border-purple-100 dark:border-purple-900/30">
                            <p className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                                👤 {partnerName}
                            </p>
                            <p className="text-base font-black text-gray-900 dark:text-white mt-0.5">
                                {formatForReport(coupleContributionStats.partnerExpenses)}
                            </p>
                            <p className="text-[10px] text-gray-400">
                                {coupleContributionStats.partnerExpensePct}% del gasto total
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {isLoading ? (
                <SkeletonStats />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Ingresos */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                                Ingresos
                            </p>
                            <span className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg">
                                <TrendingUp size={16} />
                            </span>
                        </div>
                        <p className="text-2xl font-black text-gray-900 dark:text-white">
                            {metrics ? formatForReport(metrics.current.income) : '...'}
                        </p>
                        {metrics && renderTrend(metrics.growth.income, false)}
                        {metrics && (
                            <p className="text-[11px] text-gray-400 mt-1">
                                Anterior: {formatForReport(metrics.prev.income)}
                            </p>
                        )}
                    </div>

                    {/* Gastos */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                                Gastos
                            </p>
                            <span className="p-1.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">
                                <TrendingDown size={16} />
                            </span>
                        </div>
                        <p className="text-2xl font-black text-gray-900 dark:text-white">
                            {metrics ? formatForReport(metrics.current.expense) : '...'}
                        </p>
                        {metrics && renderTrend(metrics.growth.expense, true)}
                        {metrics && (
                            <p className="text-[11px] text-gray-400 mt-1">
                                Anterior: {formatForReport(metrics.prev.expense)}
                            </p>
                        )}
                    </div>

                    {/* Balance Neto */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                                Balance Neto
                            </p>
                            <span className="p-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg">
                                <Wallet size={16} />
                            </span>
                        </div>
                        <p className={`text-2xl font-black ${
                            metrics && metrics.current.balance >= 0
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-red-500 dark:text-red-400'
                        }`}>
                            {metrics ? formatForReport(metrics.current.balance) : '...'}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-1">
                            {metrics && metrics.current.balance >= 0 ? '✨ Superávit generado' : '⚠️ Déficit del periodo'}
                        </p>
                        {metrics && (
                            <p className="text-[11px] text-gray-400">
                                Anterior: {formatForReport(metrics.prev.balance)}
                            </p>
                        )}
                    </div>

                    {/* Tasa de Ahorro */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                                Tasa de Ahorro
                            </p>
                            <span className="p-1.5 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-lg">
                                <PiggyBank size={16} />
                            </span>
                        </div>
                        <p className={`text-2xl font-black ${
                            metrics?.savingsRate !== null && (metrics?.savingsRate ?? 0) >= 20
                                ? 'text-emerald-500'
                                : metrics?.savingsRate !== null && (metrics?.savingsRate ?? 0) >= 0
                                ? 'text-amber-500'
                                : 'text-gray-400'
                        }`}>
                            {metrics && metrics.savingsRate !== null
                                ? `${metrics.savingsRate.toFixed(1)}%`
                                : 'N/D'}
                        </p>
                        <div className="w-full bg-gray-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                    (metrics?.savingsRate ?? 0) >= 20
                                        ? 'bg-emerald-500'
                                        : (metrics?.savingsRate ?? 0) >= 0
                                        ? 'bg-amber-500'
                                        : 'bg-red-500'
                                }`}
                                style={{ width: `${Math.max(0, Math.min(100, metrics?.savingsRate ?? 0))}%` }}
                            />
                        </div>
                        <p className="text-[11px] text-gray-400 mt-1">
                            {metrics && metrics.savingsRate !== null
                                ? metrics.savingsRate >= 20
                                    ? '🎯 Excelente ritmo'
                                    : metrics.savingsRate >= 0
                                    ? '👍 Ahorro moderado'
                                    : '📉 Gastos > ingresos'
                                : 'Requiere ingresos'}
                        </p>
                    </div>
                </div>
            )}

            <VampireExpenses
                transactions={processedTransactions}
                formatAmount={(n) => formatForReport(n)}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm lg:col-span-2">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                        <TrendingUp size={20} className="text-blue-500" />
                        Evolución Financiera
                    </h3>
                    {isLoading ? (
                        <SkeletonReportsChart />
                    ) : (
                        <DeferredMount timeout={450} fallback={<SkeletonReportsChart />}>
                            <TrendChart
                                transactions={processedTransactions}
                                dateRange={dateRange}
                                view={trendView}
                                formatAmount={(n) => formatForReport(n)}
                            />
                        </DeferredMount>
                    )}
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                        <PieChart size={20} className="text-purple-500" />
                        Distribución de Gastos
                    </h3>
                    {isLoading ? (
                        <div className="h-[300px] flex items-center justify-center">
                            <div className="animate-pulse w-full h-full bg-slate-100 dark:bg-slate-800 rounded-2xl" />
                        </div>
                    ) : (
                        <DeferredMount
                            timeout={550}
                            fallback={
                                <div className="h-[300px] flex items-center justify-center">
                                    <div className="animate-pulse w-full h-full bg-slate-100 dark:bg-slate-800 rounded-2xl" />
                                </div>
                            }
                        >
                            <ExpenseChart
                                transactions={processedTransactions}
                                normalizedToCurrency={displayCurrency}
                                formatAmount={(n) => formatForReport(n)}
                            />
                        </DeferredMount>
                    )}
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">
                        Top Categorías
                    </h3>
                    {isLoading ? (
                        <SkeletonReportsCategories />
                    ) : (
                        <div className="max-h-[300px] overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                            {metrics?.topCategories.map((cat) => (
                                <button
                                    key={cat.categoryKey}
                                    type="button"
                                    onClick={() => goToTransactionsFromReports({ categoryKey: cat.categoryKey })}
                                    className="w-full flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800/50 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-left transition-colors"
                                >
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                            {cat.name}
                                        </span>
                                        <span className="text-[10px] text-blue-600/80 dark:text-blue-400/80">
                                            Ver movimientos
                                        </span>
                                        <div className="w-24 h-1.5 bg-gray-200 dark:bg-slate-700 rounded-full mt-2 overflow-hidden">
                                            <div
                                                className="h-full bg-blue-500 rounded-full"
                                                style={{
                                                    width: `${
                                                        metrics.current.expense >
                                                        0
                                                            ? (cat.amount /
                                                                  metrics.current
                                                                      .expense) *
                                                              100
                                                            : 0
                                                    }%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <span className="text-sm font-bold text-gray-900 dark:text-white shrink-0">
                                        {formatForReport(cat.amount)}
                                    </span>
                                </button>
                            ))}
                            {!metrics?.topCategories.length && (
                                <p className="text-sm text-gray-500 text-center py-4">
                                    Sin gastos clasificados en este periodo
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {accountExpenseTotals.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm lg:col-span-2">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                            <Wallet size={20} className="text-amber-500" />
                            Gastos por cuenta
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {accountExpenseTotals.map(([accountKey, row]) => {
                                const pct =
                                    metrics && metrics.current.expense > 0
                                        ? (row.amount / metrics.current.expense) * 100
                                        : 0
                                return (
                                    <button
                                        key={accountKey}
                                        type="button"
                                        onClick={() =>
                                            goToTransactionsFromReports({
                                                accountId: accountKey === '__none__' ? '__none__' : accountKey,
                                            })
                                        }
                                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50 hover:bg-gray-100 dark:hover:bg-slate-800 text-left transition-colors"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                                {row.name}
                                            </p>
                                            <p className="text-[10px] text-blue-600/80 dark:text-blue-400/80">
                                                Ver movimientos
                                            </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="text-sm font-bold text-gray-900 dark:text-white">
                                                {formatForReport(row.amount)}
                                            </p>
                                            <p className="text-[10px] text-gray-400">{pct.toFixed(1)}%</p>
                                        </div>
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
