// =============================================================================
// ReportsNext — Auditoría 360° · UI-Next layer
// Misma lógica/hooks que Reports.tsx; solo capa visual rediseñada.
// Gráfico héroe: TrendChart a pantalla completa; resto en Cards colapsables.
// =============================================================================

import { useState, useMemo, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
    PieChart, Download, TrendingUp, TrendingDown,
    FileText, HelpCircle,
    ChevronDown, ChevronUp, BarChart2, LayoutDashboard, Receipt, Wallet,
    MoreHorizontal, User, Users
} from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { exportToExcel } from '../../components/dashboard/exportUtils'
import { generatePDFReport } from '../../utils/pdfGenerator'
import type { Transaction, CurrencyCode } from '../../types'
import { ExpenseChart } from '../../components/dashboard/ExpenseChart'
import { useProfile } from '../../context/ProfileContext'
import { usePrivacy } from '../../context/PrivacyContext'
import { useGamification } from '../../features/gamification/context/GamificationContext'
import { useCurrency, convertAmount, getCurrencySymbol } from '../../context/CurrencyContext'
import { TrendChart } from '../../components/reports/TrendChart'
import { HormigaExpenses } from '../../components/reports/HormigaExpenses'
import { ReportsDatePresets } from '../../components/reports/ReportsDatePresets'
import { ReportsCurrencyFilter } from '../../components/reports/ReportsCurrencyFilter'
import { InfoBadge } from '../../components/ui/InfoBadge'
import { useReportsData, DATE_PRESETS, REPORTS_CUSTOM_PRESET_ID } from '../../hooks/useReportsData'
import { differenceInCalendarDays, endOfDay, isValid, parseISO, startOfMonth } from 'date-fns'
import { roundToCent } from '../../utils/math'
import { filterTransactionsForFreeExport, getExportFreeTierMessage } from '../../utils/exportFreeTier'
import { buildReportPeriodInsight } from '../../services/agents/reportPeriod/buildReportPeriodInsights'
import { AgentResultCard } from '../../components/agents/AgentResultCard'
import { SkeletonStats, SkeletonReportsChart, SkeletonReportsCategories } from '../../components/ui/Skeleton'
import { useAccounts } from '../../hooks/useAccounts'
import { isIOS } from '../../utils/device'
import { PrivacyMask } from '../../components/ui/PrivacyMask'
import { useAuth } from '../../context/AuthContext'
import { useAccountProfiles } from '../../hooks/useJointAccount'

import { ScreenHeader } from '../components/ScreenHeader'
import { Card } from '../components/Card'
import { DeferredMount } from '../../components/ui/DeferredMount'
import { cn } from '@/lib/utils'
import { useBreakpoint } from '../../hooks/useResponsive'
import { useWorld } from '@/context/WorldContext'
import { usePlatform } from '@/context/PlatformContext'

/** Variación % vs periodo anterior; badIfPositive = true para gastos (subir es malo). */
function GrowthChip({ percent, badIfPositive }: { percent: number; badIfPositive: boolean }) {
    const isFlat = Math.abs(percent) < 0.5
    const isGood = badIfPositive ? percent < 0 : percent > 0
    const color = isFlat
        ? 'text-gray-600 dark:text-gray-400 bg-gray-100/90 dark:bg-slate-800/80'
        : isGood
          ? 'text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/45'
          : 'text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/35'
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold px-2 py-0.5 rounded-lg tabular-nums',
                color,
            )}
        >
            {!isFlat && (percent > 0 ? <TrendingUp size={12} className="shrink-0" aria-hidden /> : <TrendingDown size={12} className="shrink-0" aria-hidden />)}
            {isFlat ? 'Sin cambio relevante' : `${percent > 0 ? '+' : ''}${percent.toFixed(1)} %`}
            <span className="font-semibold opacity-75">vs ant.</span>
        </span>
    )
}

// ─── Helper: sección colapsable ─────────────────────────────────────────────
function CollapsibleSection({
    title,
    icon,
    defaultOpen = true,
    children,
}: {
    title: string
    icon: React.ReactNode
    defaultOpen?: boolean
    children: React.ReactNode
}) {
    const [open, setOpen] = useState(defaultOpen)
    return (
        <Card padding="none" className="overflow-hidden">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50/50 dark:hover:bg-slate-800/50 transition-colors"
            >
                <div className="flex items-center gap-3 text-base font-bold text-gray-900 dark:text-white">
                    {icon}
                    {title}
                </div>
                <div className="text-gray-400 dark:text-gray-500 shrink-0">
                    {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
            </button>
            {open && <div className="px-5 pb-5">{children}</div>}
        </Card>
    )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function ReportsNext() {
    const queryClient = useQueryClient()
    const navigate = useNavigate()
    const [presetId, setPresetId] = useState('this_month')
    const [customStartStr, setCustomStartStr] = useState('')
    const [customEndStr, setCustomEndStr] = useState('')
    const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'base'>('base')
    const [showReportsMobileMenu, setShowReportsMobileMenu] = useState(false)

    const { isPremium, profile } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const isPwaFreeUser = hidePremiumLockUi && !isPremium
    const { mode } = useWorld()
    const { user: authUser } = useAuth()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { isPrivacyEnabled } = usePrivacy()
    const { format: formatMoney, formatExplicit, currency, rates } = useCurrency()
    const { checkMission } = useGamification()
    const isMdUp = useBreakpoint('md')
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'partner'>('all')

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

    // Carga diferida al primer paint
    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['reports'] })
            queryClient.invalidateQueries({ queryKey: ['reports-prev'] })
        }
        if (isIOS()) { const t = setTimeout(run, 400); return () => clearTimeout(t) }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [queryClient])

    // iOS PWA: al volver a visible
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['reports'] })
            queryClient.invalidateQueries({ queryKey: ['reports-prev'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient])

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

    const processedTransactions = useMemo(() => {
        let txs = transactions
        if (mode === 'joint' && ownerFilter !== 'all') {
            if (ownerFilter === 'mine') txs = txs.filter(t => t.user_id === authUser?.id)
            if (ownerFilter === 'partner') txs = txs.filter(t => t.user_id !== authUser?.id)
        }

        if (currencyFilter === 'base') {
            return txs.map((t) => ({
                ...t,
                amount: convertAmount(Number(t.amount), (t.currency || 'PEN') as CurrencyCode, currency, rates),
                currency: currency as CurrencyCode,
            }))
        }
        return txs.filter((t) => (t.currency || 'PEN') === currencyFilter).map((t) => ({ ...t, amount: Number(t.amount) }))
    }, [transactions, currencyFilter, currency, rates, ownerFilter, mode, authUser?.id])

    const transactionsExportPayload = useMemo(() => {
        if (isPremium) return processedTransactions
        return filterTransactionsForFreeExport(processedTransactions)
    }, [isPremium, processedTransactions])

    const processedPrevTransactions = useMemo(() => {
        let txs = prevTransactions
        if (mode === 'joint' && ownerFilter !== 'all') {
            if (ownerFilter === 'mine') txs = txs.filter(t => t.user_id === authUser?.id)
            if (ownerFilter === 'partner') txs = txs.filter(t => t.user_id !== authUser?.id)
        }

        if (currencyFilter === 'base') {
            return txs.map((t) => ({
                ...t,
                amount: convertAmount(Number(t.amount), (t.currency || 'PEN') as CurrencyCode, currency, rates),
                currency: currency as CurrencyCode,
            }))
        }
        return txs.filter((t) => (t.currency || 'PEN') === currencyFilter).map((t) => ({ ...t, amount: Number(t.amount) }))
    }, [prevTransactions, currencyFilter, currency, rates, ownerFilter, mode, authUser?.id])

    const formatForReport = (amount: number) =>
        displayCurrency === currency
            ? formatMoney(amount)
            : formatExplicit(amount, displayCurrency)

    const metrics = useMemo(() => {
        if (!processedTransactions.length && !processedPrevTransactions.length) return null

        const calculateTotals = (txs: Transaction[]) => {
            const expense = roundToCent(txs.filter((t) => t.type === 'expense').reduce((acc, curr) => acc + Number(curr.amount), 0))
            const income = roundToCent(txs.filter((t) => t.type === 'income').reduce((acc, curr) => acc + Number(curr.amount), 0))
            return { expense, income, balance: roundToCent(income - expense) }
        }

        const current = calculateTotals(processedTransactions)
        const prev = calculateTotals(processedPrevTransactions)

        const getGrowth = (curr: number, pre: number) => {
            if (pre === 0) return curr > 0 ? 100 : 0
            return ((curr - pre) / pre) * 100
        }

        const categoryBuckets: Record<string, { name: string; amount: number }> = {}
        processedTransactions.filter((t) => t.type === 'expense').forEach((t) => {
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

        const memberBuckets: Record<string, number> = {}
        processedTransactions.filter(t => t.type === 'expense').forEach(t => {
            const uid = t.user_id || 'unknown'
            memberBuckets[uid] = roundToCent((memberBuckets[uid] || 0) + Number(t.amount))
        })

        return { current, prev, growth: { expense: getGrowth(current.expense, prev.expense), income: getGrowth(current.income, prev.income) }, topCategories, memberBuckets }
    }, [processedTransactions, processedPrevTransactions])

    const uncategorizedExpenseSharePct = useMemo(() => {
        if (!metrics || metrics.current.expense <= 0) return 0
        const u = metrics.topCategories.find((c) => c.categoryKey === '__uncategorized__')
        if (!u) return 0
        return roundToCent((u.amount / metrics.current.expense) * 100)
    }, [metrics])

    const handleExcelExport = async () => {
        await exportToExcel(transactionsExportPayload, displayCurrency, true)
        checkMission('EXPORT_EXCEL')
    }

    const handlePdfExport = () => {
        generatePDFReport(transactionsExportPayload, getCurrencySymbol(displayCurrency), profile?.full_name?.split(' ')[0] || 'Usuario', true)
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

    const reportPeriodInsight = useMemo(() => {
        if (!metrics) return null
        const formatAmount = (n: number) =>
            displayCurrency === currency ? formatMoney(n) : formatExplicit(n, displayCurrency)
        return buildReportPeriodInsight({
            presetLabel,
            transactionCount: processedTransactions.length,
            metrics,
            uncategorizedExpenseSharePct,
            formatAmount,
        })
    }, [
        metrics,
        presetLabel,
        processedTransactions.length,
        uncategorizedExpenseSharePct,
        displayCurrency,
        currency,
        isPrivacyEnabled,
    ])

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
        <div className="pb-24 max-w-7xl mx-auto space-y-6">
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
                            className="flex flex-col gap-2 h-auto py-4 text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-900/10"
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
                                'Gastos Hormiga: Identifica pagos recurrentes y pequeños gastos que desangran tu billetera.',
                                'Análisis de Tendencias: Visualiza la evolución diaria y mensual de tu dinero.',
                                'Filtro Multimoneda: Ve todo en tu moneda o solo gastos en una divisa específica.',
                            ]}
                            icon={HelpCircle}
                        />
                    </div>
                </div>
            </Modal>

            {/* ── Header ── */}
            <ScreenHeader
                title={mode === 'joint' ? "Nuestra Auditoría 360°" : "Auditoría 360°"}
                subtitle={mode === 'joint' ? "Análisis profundo de su mundo compartido" : "Análisis profundo de sus finanzas"}
                icon={<PieChart size={24} className={mode === 'joint' ? "text-purple-500" : "text-primary-500"} />}
                actions={
                    <>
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
                        <div className="hidden md:flex max-w-full flex-wrap items-center justify-end gap-2 sm:max-w-lg">
                            <Button
                                onClick={handlePdfExport}
                                variant="outline"
                                className={cn(
                                    'gap-1.5 rounded-xl border-gray-200 dark:border-white/10',
                                    isPremium
                                        ? 'text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/30'
                                        : 'text-red-600/90 dark:text-red-400/90 border-red-200/80 dark:border-red-900/25',
                                )}
                                title="Exportar PDF"
                            >
                                <FileText size={16} />
                                <span className="text-sm font-bold">PDF</span>
                            </Button>
                            <Button
                                onClick={handleExcelExport}
                                variant="outline"
                                className={cn(
                                    'gap-1.5 rounded-xl border-gray-200 dark:border-white/10',
                                    isPremium
                                        ? 'text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30'
                                        : 'text-emerald-600/90 dark:text-emerald-400/90 border-emerald-200/80 dark:border-emerald-900/25',
                                )}
                                title="Exportar Excel"
                            >
                                <Download size={16} />
                                <span className="text-sm font-bold">Excel</span>
                            </Button>
                            <InfoBadge
                                title="Auditoría Financiera 360°"
                                description="Análisis profundo y visual de tu comportamiento financiero para detectar ahorros ocultos."
                                bulletPoints={[
                                    'Comparativas Temporales: Entiende cuánto crecieron tus gastos vs el periodo anterior.',
                                    'Gastos Hormiga: Identifica pagos recurrentes y pequeños gastos que desangran tu billetera.',
                                    'Análisis de Tendencias: Visualiza la evolución diaria y mensual de tu dinero.',
                                    'Filtro Multimoneda: Ve todo en tu moneda o solo gastos en una divisa específica.',
                                ]}
                                icon={HelpCircle}
                            />
                        </div>
                    </>
                }
            />

            <div className="px-4 sm:px-6 space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to="/vista-general"
                        state={{ dashboardTab: 'analisis' }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wide text-primary-700 dark:text-primary-300 bg-primary-50/90 dark:bg-primary-900/25 border border-primary-200/60 dark:border-primary-500/20 hover:bg-primary-100/80 dark:hover:bg-primary-900/35 transition-colors"
                    >
                        <LayoutDashboard size={14} strokeWidth={2.25} />
                        Inicio · análisis
                    </Link>
                    <Link
                        to="/transactions"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wide text-gray-600 dark:text-gray-300 bg-gray-100/90 dark:bg-slate-800/80 border border-gray-200/80 dark:border-white/10 hover:bg-gray-200/70 dark:hover:bg-slate-700/80 transition-colors"
                    >
                        <Receipt size={14} strokeWidth={2.25} />
                        Movimientos
                    </Link>
                </div>

                {/* ── Filtros ── */}
                <Card padding="sm" className="space-y-4">
                    {mode === 'joint' && (
                        <div className="flex flex-wrap items-center gap-3 pb-6 border-b border-gray-100 dark:border-white/5">
                            <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest mr-2">Filtrar por miembro:</span>
                            {[
                                { id: 'all', label: 'Todos los miembros', icon: <Users size={14} /> },
                                { id: 'mine', label: profile?.full_name?.split(' ')[0] || 'Usuario', icon: <User size={14} /> },
                                { id: 'partner', label: profiles?.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || 'Socio', icon: <User size={14} /> }
                            ].map((btn) => (
                                <button
                                    key={btn.id}
                                    onClick={() => setOwnerFilter(btn.id as any)}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm border",
                                        ownerFilter === btn.id
                                            ? 'bg-primary-600 text-white border-primary-600 shadow-md shadow-primary-500/20 active:scale-95'
                                            : 'bg-white dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-gray-200 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-slate-800'
                                    )}
                                >
                                    {btn.icon}
                                    {btn.label}
                                </button>
                            ))}
                        </div>
                    )}
                    <ReportsDatePresets value={presetId} onChange={handlePresetChange} showCustom />

                    {presetId === REPORTS_CUSTOM_PRESET_ID && (
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1 border-t border-gray-100 dark:border-white/5">
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300">
                                <span className="w-12 shrink-0">Desde</span>
                                <input
                                    type="date"
                                    value={customStartStr}
                                    onChange={(e) => setCustomStartStr(e.target.value)}
                                    className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm text-gray-900 dark:text-white"
                                />
                            </label>
                            <label className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300">
                                <span className="w-12 shrink-0">Hasta</span>
                                <input
                                    type="date"
                                    value={customEndStr}
                                    onChange={(e) => setCustomEndStr(e.target.value)}
                                    className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm text-gray-900 dark:text-white"
                                />
                            </label>
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-300 flex-1">
                            {presetLabel} · {format(dateRange.start, 'd MMM', { locale: es })} – {format(dateRange.end, 'd MMM yyyy', { locale: es })}
                        </span>

                        <div className="flex flex-wrap items-center gap-3">

                            <ReportsCurrencyFilter
                                value={currencyFilter}
                                onChange={setCurrencyFilter}
                                baseCurrency={currency}
                                availableCurrencies={availableCurrencies}
                            />
                        </div>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-gray-400 dark:text-gray-500 leading-snug pt-3 border-t border-gray-100 dark:border-white/5">
                        La comparativa usa el periodo anterior asociado a cada filtro; en rango personalizado, una ventana de la misma duración inmediatamente anterior.
                    </p>
                </Card>

                {!isLoading && !isPwaFreeUser && reportPeriodInsight && (
                    <div className="rounded-2xl border border-primary-200/55 dark:border-primary-500/30 overflow-hidden shadow-sm">
                        <div className="bg-gray-100/95 dark:bg-slate-950 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-gray-200/80 dark:border-white/10">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-primary-800 dark:text-primary-200">
                                {mode === 'joint' ? "Informe de su alianza" : "Informe del periodo"}
                            </p>
                            <p className="text-[11px] sm:text-xs text-gray-900 dark:text-gray-100 mt-1.5 leading-relaxed max-w-xl font-medium">
                                {mode === 'joint' 
                                    ? "Lectura automática de su periodo: usa las mismas fechas, vista y filtros que eligieron arriba."
                                    : "Lectura automática de tu periodo: usa las mismas fechas, vista y filtros que elegiste arriba."
                                }
                            </p>
                        </div>
                        <div className="bg-white dark:bg-slate-900/95 px-4 py-4 sm:px-5 sm:py-5">
                            <AgentResultCard result={reportPeriodInsight} privacyWrapMetric />
                        </div>
                    </div>
                )}

                {!isLoading && processedTransactions.length === 0 && (
                    <Card className="border-dashed border-primary-200/60 dark:border-primary-500/20 bg-primary-50/30 dark:bg-primary-900/10">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-100">
                            Aún no hay movimientos en este periodo
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-3">
                            Registra gastos o ingresos para ver tendencias y categorías aquí.
                        </p>
                        <Link
                            to="/transactions"
                            className="inline-flex items-center gap-2 text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
                        >
                            <Receipt size={16} />
                            Ir a movimientos
                        </Link>
                    </Card>
                )}

                {/* ── Stats (3 KPIs) ── */}
                {isLoading ? (
                    <SkeletonStats />
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {/* Gastos primero: eje mental de control */}
                        <Card className="flex flex-col gap-0.5 border-rose-100/60 dark:border-rose-900/20 bg-gradient-to-b from-white to-rose-50/30 dark:from-slate-900 dark:to-rose-950/15">
                            <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">Gastos</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white tabular-nums">
                                <PrivacyMask>{metrics ? formatForReport(metrics.current.expense) : '—'}</PrivacyMask>
                            </p>
                            {metrics && <GrowthChip percent={metrics.growth.expense} badIfPositive />}
                            {metrics && (
                                <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-2 pt-2 border-t border-gray-100/80 dark:border-white/10">
                                    Periodo anterior:{' '}
                                    <PrivacyMask>{formatForReport(metrics.prev.expense)}</PrivacyMask>
                                </p>
                            )}
                        </Card>

                        <Card className="flex flex-col gap-0.5 border-emerald-100/60 dark:border-emerald-900/20 bg-gradient-to-b from-white to-emerald-50/30 dark:from-slate-900 dark:to-emerald-950/15">
                            <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">Ingresos</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white tabular-nums">
                                <PrivacyMask>{metrics ? formatForReport(metrics.current.income) : '—'}</PrivacyMask>
                            </p>
                            {metrics && <GrowthChip percent={metrics.growth.income} badIfPositive={false} />}
                            {metrics && (
                                <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-2 pt-2 border-t border-gray-100/80 dark:border-white/10">
                                    Periodo anterior:{' '}
                                    <PrivacyMask>{formatForReport(metrics.prev.income)}</PrivacyMask>
                                </p>
                            )}
                        </Card>

                        <Card className="flex flex-col gap-0.5 ring-1 ring-primary-200/40 dark:ring-primary-500/20 bg-gradient-to-b from-primary-50/40 to-white dark:from-slate-900 dark:to-slate-950">
                            <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest">Balance del periodo</p>
                            <p
                                className={cn(
                                    'text-2xl font-black tabular-nums',
                                    metrics && metrics.current.balance >= 0
                                        ? 'text-primary-600 dark:text-primary-400'
                                        : 'text-rose-500 dark:text-rose-400',
                                )}
                            >
                                <PrivacyMask>{metrics ? formatForReport(metrics.current.balance) : '—'}</PrivacyMask>
                            </p>
                            <p className="text-[11px] text-gray-700 dark:text-gray-200 mt-1 leading-snug font-medium">
                                Ingresos menos gastos en el rango seleccionado
                            </p>
                            {metrics && (
                                <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-2 pt-2 border-t border-gray-100/80 dark:border-white/10">
                                    Periodo anterior:{' '}
                                    <PrivacyMask>{formatForReport(metrics.prev.balance)}</PrivacyMask>
                                </p>
                            )}
                        </Card>
                    </div>
                )}

                {/* ── GRÁFICO HÉROE: Evolución Financiera ── */}
                <Card padding="none" className="overflow-hidden">
                    <div className="flex items-center gap-3 p-5 pb-0">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20">
                            <TrendingUp size={20} className="text-primary-600 dark:text-primary-400" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-gray-900 dark:text-white">
                                {mode === 'joint' ? "Evolución financiera conjunta" : "Evolución financiera"}
                            </h2>
                            <p className="text-xs text-gray-400 dark:text-gray-500">
                                {format(dateRange.start, "d MMM", { locale: es })} –{' '}
                                {format(dateRange.end, "d MMM yyyy", { locale: es })}
                                <span className="text-gray-400/80 dark:text-gray-500/80">
                                    {' '}
                                    · {presetLabel}
                                    {trendView === 'daily' ? ' · agregación diaria' : ' · agregación mensual'}
                                </span>
                            </p>
                        </div>
                    </div>
                    <div className="p-5">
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
                </Card>

                {/* ── Distribución de Gastos + Top Categorías ── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <CollapsibleSection
                        title="Distribución de gastos"
                        icon={<PieChart size={18} className="text-purple-500" />}
                        defaultOpen={isMdUp}
                    >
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
                    </CollapsibleSection>

                    <CollapsibleSection
                        title="Top categorías"
                        icon={<BarChart2 size={18} className="text-primary-500" />}
                        defaultOpen={isMdUp}
                    >
                        {isLoading ? (
                            <SkeletonReportsCategories />
                        ) : (
                            <div className="max-h-[320px] overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                                {metrics?.topCategories.map((cat) => {
                                    const pct = metrics.current.expense > 0
                                        ? (cat.amount / metrics.current.expense) * 100
                                        : 0
                                    return (
                                        <button
                                            key={cat.categoryKey}
                                            type="button"
                                            onClick={() => goToTransactionsFromReports({ categoryKey: cat.categoryKey })}
                                            className="w-full flex items-center gap-3 p-3 bg-gray-50 dark:bg-slate-800/50 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-left"
                                        >
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{cat.name}</p>
                                                <p className="text-[10px] text-primary-600/80 dark:text-primary-400/80 mt-0.5">
                                                    Ver movimientos
                                                </p>
                                                <div className="w-full h-1.5 bg-gray-200 dark:bg-slate-700 rounded-full mt-1.5 overflow-hidden">
                                                    <div
                                                        className="h-full bg-primary-500 dark:bg-primary-400 rounded-full transition-all duration-500"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span className="text-sm font-black text-gray-900 dark:text-white">
                                                    <PrivacyMask>{formatForReport(cat.amount)}</PrivacyMask>
                                                </span>
                                                <p className="text-[10px] text-gray-400 dark:text-gray-500">{pct.toFixed(1)}%</p>
                                            </div>
                                        </button>
                                    )
                                })}
                                {!metrics?.topCategories.length && (
                                    <p className="text-sm text-gray-400 text-center py-6">Sin gastos clasificados en este periodo</p>
                                )}
                            </div>
                        )}
                    </CollapsibleSection>
                </div>

                {/* ── Desglose por Miembro (Solo en Alianza) ── */}
                {mode === 'joint' && metrics && (
                    <CollapsibleSection
                        title="Balance por Miembro"
                        icon={<Users size={18} className="text-indigo-500" />}
                        defaultOpen={true}
                    >
                        <div className="space-y-4">
                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Comparativa de gastos individuales en pareja.</p>
                            {profiles?.filter(p => metrics.memberBuckets[p.id] !== undefined || p.id === authUser?.id).map(p => {
                                const amount = metrics.memberBuckets[p.id] || 0
                                const pct = metrics.current.expense > 0 ? (amount / metrics.current.expense) * 100 : 0
                                const isMe = p.id === authUser?.id
                                return (
                                    <div key={p.id} className="space-y-1.5">
                                        <div className="flex justify-between items-end">
                                            <div className="flex items-center gap-2">
                                                <div className={cn(
                                                    "w-2 h-2 rounded-full",
                                                    isMe ? "bg-primary-500" : "bg-indigo-500"
                                                )} />
                                                <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                                    {p.full_name?.split(' ')[0] || (isMe ? "Tú" : "Pareja")}
                                                </span>
                                            </div>
                                            <span className="text-sm font-black text-slate-900 dark:text-white">
                                                <PrivacyMask>{formatForReport(amount)}</PrivacyMask>
                                                <span className="ml-2 text-[10px] text-slate-400 font-normal">({pct.toFixed(1)}%)</span>
                                            </span>
                                        </div>
                                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div 
                                                className={cn(
                                                    "h-full rounded-full transition-all duration-700",
                                                    isMe ? "bg-primary-500 shadow-[0_0_8px_rgba(var(--primary-500),0.4)]" : "bg-indigo-500"
                                                )}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </CollapsibleSection>
                )}

                {accountExpenseTotals.length > 0 && (
                    <CollapsibleSection
                        title="Gastos por cuenta"
                        icon={<Wallet size={18} className="text-amber-600 dark:text-amber-400" />}
                        defaultOpen={false}
                    >
                        <div className="space-y-2">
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
                                        className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-left"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{row.name}</p>
                                            <p className="text-[10px] text-primary-600/80 dark:text-primary-400/80">Ver movimientos</p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="text-sm font-black text-gray-900 dark:text-white">
                                                <PrivacyMask>{formatForReport(row.amount)}</PrivacyMask>
                                            </p>
                                            <p className="text-[10px] text-gray-400">{pct.toFixed(1)}%</p>
                                        </div>
                                    </button>
                                )
                            })}
                        </div>
                    </CollapsibleSection>
                )}

                {/* ── Gastos Hormiga ── */}
                <CollapsibleSection
                    title="Gastos hormiga"
                    icon={<span className="text-lg" aria-hidden>🧛</span>}
                    defaultOpen={false}
                >
                <div className="grid grid-cols-1 gap-6">
                    <HormigaExpenses
                        transactions={processedTransactions}
                        formatAmount={(n) => formatForReport(n)}
                    />
                </div>
                </CollapsibleSection>
            </div>

        </div>
    )
}
