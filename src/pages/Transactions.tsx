import { useState, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { Search, TrendingUp, Download, Upload, FileText, Filter, Edit, Trash2, MoreHorizontal, Wallet, CreditCard, HelpCircle, X, ChevronDown, Sparkles, Lock } from 'lucide-react'

import { InfoBadge } from '../components/ui/InfoBadge'
import { transactionService } from '../services/transactions'
import { useAuth } from '../context/AuthContext'
import type { Transaction, CurrencyCode } from '../types'

import { useCurrency, getCurrencySymbol, convertAmount } from '../context/CurrencyContext'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { CSVImporter } from '../components/tools/CSVImporter'
import { useProfile } from '../context/ProfileContext'
import { exportToExcel } from '../components/dashboard/exportUtils'
import { generatePDFReport } from '../utils/pdfGenerator'
import { TransactionForm } from '../components/transactions/TransactionForm'
import toast from 'react-hot-toast'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { TransactionSkeleton } from '../components/skeletons/TransactionSkeleton'
import { useAccounts } from '../hooks/useAccounts'
import { useTransactions } from '../hooks/useTransactions'
import { useDebounce } from '../hooks/useDebounce'
import { parseDateLocal, todayLocal, formatTimeLocal } from '../utils/dateParser'
import { roundToCent } from '../utils/math'
import { filterTransactionsForFreeExport, getExportFreeTierMessage } from '../utils/exportFreeTier'
import { isTransactionDateMutable, transactionMutationWindowHint } from '@/utils/transactionMutationWindow'

import { useAccountProfiles } from '../hooks/useJointAccount'
import { AccountBalanceHeader } from '../components/accounts/AccountBalanceHeader'
import { useTransactionsRealtime } from '../hooks/useTransactionsRealtime'
import { isIOS } from '../utils/device'
import { useWorld } from '@/context/WorldContext'

import { PullToRefresh } from '@/components/ui/PullToRefresh'

export default function Transactions() {
    const { formatExplicit, rates } = useCurrency()
    const { user: authUser } = useAuth()
    const { isPremium, profile } = useProfile()
    const { checkMission } = useGamification()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { accounts } = useAccounts()
    const { mode } = useWorld()
    const { data: transactions = [], isLoading, refetch } = useTransactions({ limit: 0, world: mode })
    const location = useLocation()
    const queryClient = useQueryClient()

    const [searchTerm, setSearchTerm] = useState('')
    const debouncedSearch = useDebounce(searchTerm, 300)
    const [expandedId, setExpandedId] = useState<string | null>(null)
    const [isImportModalOpen, setIsImportModalOpen] = useState(false)
    const [showMobileMenu, setShowMobileMenu] = useState(false)
    const [isFiltersOpen, setIsFiltersOpen] = useState(false)
    const [, setMoodMap] = useState<Record<string, string>>({})

    // Edit State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)

    // Bulk selection state
    const [selectedIds, setSelectedIds] = useState<string[]>([])

    const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all')
    const [dateRange, setDateRange] = useState<{ start: string, end: string }>({ start: '', end: '' })
    /** Filtro desde Reportes: categoría concreta, sin categoría, o todo */
    const [categoryKeyFilter, setCategoryKeyFilter] = useState<'all' | '__uncategorized__' | string>('all')
    /** `__none__` = movimientos sin cuenta enlazada */
    const [accountIdFilter, setAccountIdFilter] = useState<'all' | '__none__' | string>('all')
    /** User filter for joint mode */
    const [userIdFilter, setUserIdFilter] = useState<'all' | string>('all')

    // Por defecto mostrar 'Todas' las monedas para una bitácora cronológica completa
    const [viewCurrency, setViewCurrency] = useState<CurrencyCode | 'all'>('all')

    // Mobile UX: priorizar la lista y dejar bloques secundarios colapsables
    const isMobile = useMemo(() => {
        if (typeof navigator === 'undefined') return false
        return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
    }, [])
    const [showBalancesMobile, setShowBalancesMobile] = useState(false)
    const [showStatsMobile, setShowStatsMobile] = useState(false)

    // Si la navegación trae una moneda específica en el estado, aplicarla
    useEffect(() => {
        if (location.state?.currency) {
            setViewCurrency(location.state.currency as CurrencyCode)
        }
    }, [location.state])

    // Mundo global
    useEffect(() => {
        setSelectedIds([])
        setUserIdFilter('all')
    }, [mode])


    useEffect(() => {
        const state = location.state as {
            type?: 'income' | 'expense'
            month?: number
            year?: number
            searchTerm?: string
            highlightId?: string
            txDate?: string
            fromReports?: {
                dateStart: string
                dateEnd: string
                expenseOnly?: boolean
                categoryKey?: string
                accountId?: string
            }
        } | null
        if (!state) return

        if (state.searchTerm) {
            setSearchTerm(state.searchTerm)
        }
        if (state.highlightId) {
            setExpandedId(state.highlightId)
        }
        if (state.txDate) {
            const txDateObj = new Date(state.txDate)
            if (!isNaN(txDateObj.getTime())) {
                const year = txDateObj.getFullYear()
                const month = txDateObj.getMonth()
                const start = new Date(year, month, 1)
                const end = new Date(year, month + 1, 0)
                setDateRange({
                    start: format(start, 'yyyy-MM-dd'),
                    end: format(end, 'yyyy-MM-dd')
                })
            }
        }

        if (state.fromReports) {
            const fr = state.fromReports
            setDateRange({ start: fr.dateStart, end: fr.dateEnd })
            if (fr.expenseOnly) setTypeFilter('expense')
            if (fr.categoryKey) setCategoryKeyFilter(fr.categoryKey)
            else setCategoryKeyFilter('all')
            if (fr.accountId) setAccountIdFilter(fr.accountId as 'all' | '__none__' | string)
            else setAccountIdFilter('all')
            setIsFiltersOpen(true)
            checkMission('FILTER_TRANSACTIONS')
        }
        if (state.type) setTypeFilter(state.type)
        if (state.month !== undefined && state.year !== undefined) {
            const start = new Date(state.year, state.month, 1)
            const end = new Date(state.year, state.month + 1, 0)
            setDateRange({
                start: format(start, 'yyyy-MM-dd'),
                end: format(end, 'yyyy-MM-dd')
            })
            setIsFiltersOpen(true)
            checkMission('FILTER_TRANSACTIONS')
        }
    }, [location])

    // Load Moods from LocalStorage (iOS: diferir para no competir con el primer frame al abrir la vista)
    useEffect(() => {
        const loadMoods = () => {
            try {
                const storedMoods = JSON.parse(localStorage.getItem('tx_moods') || '{}')
                setMoodMap(storedMoods)
            } catch (e) {
                console.error('Error loading moods', e)
            }
        }
        if (isIOS()) {
            const t = setTimeout(loadMoods, 0)
            return () => clearTimeout(t)
        }
        loadMoods()
    }, [])

    // Realtime: sincronización instantánea cuando otro dispositivo o usuario crea/edita/elimina
    useTransactionsRealtime(authUser?.id, () => {
        refetch()
        setSelectedIds([])
    })

    const handleDelete = async (id: string) => {
        const tx = transactions.find((t) => t.id === id)
        if (tx?.user_id && authUser?.id && tx.user_id !== authUser.id) {
            toast.error('No puedes eliminar movimientos registrados por tu pareja')
            return
        }
        if (tx && !isTransactionDateMutable(tx.date)) {
            toast.error(transactionMutationWindowHint())
            return
        }
        if (!confirm('¿Estás seguro de eliminar esta transacción? Esta acción no se puede deshacer.')) return

        try {
            await transactionService.deleteTransaction(id)
            toast.success('Transacción eliminada')
            // Invalidate ALL transaction queries to refresh Dashboard balance
            await queryClient.invalidateQueries({ queryKey: ['transactions', mode], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats', mode] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview', mode] })
            await queryClient.invalidateQueries({ queryKey: ['accounts'] })
            refetch()
        } catch (error) {
            toast.error('Error al eliminar')
        }
    }

    const handleBulkDelete = async () => {
        const mutableIds = selectedIds.filter((id) => {
            const t = transactions.find((x) => x.id === id)
            const isOwn = !t?.user_id || !authUser?.id || t.user_id === authUser.id
            return t && isOwn && isTransactionDateMutable(t.date)
        })
        if (mutableIds.length === 0) {
            toast.error('No tienes movimientos propios mutables seleccionados.')
            return
        }
        if (mutableIds.length < selectedIds.length) {
            toast(`Solo se eliminarán ${mutableIds.length} movimiento(s) propios dentro de la ventana de 45 días.`, { icon: '⚠️' })
        }
        if (!confirm(`¿Eliminar ${mutableIds.length} transacciones?`)) return
        try {
            await transactionService.bulkDeleteTransactions(mutableIds)
            toast.success(`${mutableIds.length} transacciones eliminadas`)
            await queryClient.invalidateQueries({ queryKey: ['transactions', mode], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats', mode] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview', mode] })
            await queryClient.invalidateQueries({ queryKey: ['accounts'] })
            refetch()
            setSelectedIds([])
        } catch (e) {
            toast.error('Error al eliminar')
        }
    }

    const handleBulkCategory = async (catId: string) => {
        const mutableIds = selectedIds.filter((id) => {
            const t = transactions.find((x) => x.id === id)
            const isOwn = !t?.user_id || !authUser?.id || t.user_id === authUser.id
            return t && isOwn && isTransactionDateMutable(t.date)
        })
        if (mutableIds.length === 0) {
            toast.error('No tienes movimientos propios mutables seleccionados.')
            return
        }
        try {
            await transactionService.bulkUpdateCategory(mutableIds, catId)
            toast.success('Categorías actualizadas')
            await queryClient.invalidateQueries({ queryKey: ['finance-overview', mode] })
            refetch()
            setSelectedIds([])
        } catch (e) {
            toast.error('Error al actualizar')
        }
    }

    const handleEdit = (transaction: Transaction) => {
        if (transaction.user_id && authUser?.id && transaction.user_id !== authUser.id) {
            toast.error('No puedes editar movimientos registrados por tu pareja')
            return
        }
        if (!isTransactionDateMutable(transaction.date)) {
            toast.error(transactionMutationWindowHint())
            return
        }
        setEditingTransaction(transaction)
        setIsEditModalOpen(true)
    }


    const filteredTransactions = useMemo(() => {
        const seenIds = new Set<string>()
        return transactions.filter(t => {
            if (!t?.id || seenIds.has(t.id)) return false
            if (t.mirror_of != null) return false
            seenIds.add(t.id)

            if (mode === 'personal' && authUser?.id != null && t.user_id !== authUser.id) return false
            if (viewCurrency !== 'all') {
                const effectiveCurrency = (t.currency || profile?.currency || 'PEN') as CurrencyCode
                if (effectiveCurrency !== viewCurrency) return false
            }

            const matchesSearch = !debouncedSearch ||
                t.description.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                t.category?.name?.toLowerCase().includes(debouncedSearch.toLowerCase())
            const matchesType = typeFilter === 'all' || t.type === typeFilter

            let matchesDate = true
            if (dateRange.start) matchesDate = matchesDate && t.date >= dateRange.start
            if (dateRange.end) matchesDate = matchesDate && t.date <= dateRange.end

            let matchesCategoryKey = true
            if (categoryKeyFilter === '__uncategorized__') {
                matchesCategoryKey = !t.category_id
            } else if (categoryKeyFilter !== 'all') {
                matchesCategoryKey = t.category_id === categoryKeyFilter
            }

            let matchesAccount = true
            if (accountIdFilter === '__none__') {
                matchesAccount = !t.account_id
            } else if (accountIdFilter !== 'all') {
                matchesAccount = t.account_id === accountIdFilter
            }

            let matchesUser = true;
            if (mode === 'joint' && userIdFilter !== 'all') {
                matchesUser = t.user_id === userIdFilter;
            }

            return matchesSearch && matchesType && matchesDate && matchesCategoryKey && matchesAccount && matchesUser
        })
    }, [transactions, debouncedSearch, typeFilter, dateRange, mode, authUser?.id, viewCurrency, profile?.currency, categoryKeyFilter, accountIdFilter, userIdFilter])

    const exportCurrency = (viewCurrency === 'all' ? (profile?.currency || 'PEN') : viewCurrency) as CurrencyCode

    const transactionsForExport = useMemo(() => {
        if (viewCurrency !== 'all') return filteredTransactions
        const base = (profile?.currency || 'PEN') as CurrencyCode
        return filteredTransactions.map(t => ({
            ...t,
            amount: convertAmount(Number(t.amount), (t.currency || base) as CurrencyCode, base, rates)
        }))
    }, [filteredTransactions, viewCurrency, profile?.currency, rates])

    const transactionsExportPayload = useMemo(() => {
        if (isPremium) return transactionsForExport
        return filterTransactionsForFreeExport(transactionsForExport)
    }, [isPremium, transactionsForExport])

    const handleExportPDF = () => {
        const userName = profile?.full_name || authUser?.user_metadata?.full_name || 'Usuario'
        generatePDFReport(transactionsExportPayload, getCurrencySymbol(exportCurrency), userName, viewCurrency === 'all')
        checkMission('EXPORT_PDF') // Gamification Trigger
    }

    const handleExportExcel = async () => {
        await exportToExcel(transactionsExportPayload, exportCurrency, viewCurrency === 'all')
        checkMission('EXPORT_EXCEL') // Gamification Trigger
    }


    const stats = useMemo(() => {
        // Con una moneda concreta: sumar en esa moneda (sin convertir). Con "Todas": no sumar montos (serían mezcla de monedas).
        if (viewCurrency === 'all') {
            return {
                income: null as number | null,
                expense: null as number | null,
                count: filteredTransactions.length
            }
        }
        const income = roundToCent(filteredTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + Number(t.amount), 0))
        const expense = roundToCent(filteredTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + Number(t.amount), 0))
        return {
            income,
            expense,
            count: filteredTransactions.length
        }
    }, [filteredTransactions, viewCurrency])

    const availableCurrencies = useMemo(() => {
        const currencies = new Set<string>()
        currencies.add('all') // "Todas" para ver todas las transacciones
        if (profile?.currency) currencies.add(profile.currency)
        transactions.forEach(t => { if (t.currency) currencies.add(t.currency) })
        accounts.forEach(a => { if (a.currency) currencies.add(a.currency) })
        return Array.from(currencies) as (CurrencyCode | 'all')[]
    }, [transactions, profile?.currency, accounts])

    // Grupos por fecha para virtualización (todayLocal para headers)
    const dateGroups = useMemo(() => {
        const grouped = filteredTransactions.reduce((acc, t) => {
            const d = t.date || todayLocal()
            if (!acc[d]) acc[d] = []
            acc[d].push(t)
            return acc
        }, {} as Record<string, Transaction[]>)

        const todayStr = todayLocal()
        const yesterdayObj = parseDateLocal(todayStr)
        yesterdayObj.setDate(yesterdayObj.getDate() - 1)
        const yesterdayStr = format(yesterdayObj, 'yyyy-MM-dd')

        return Object.keys(grouped)
            .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
            .map(date => {
                const dateObj = parseDateLocal(date)
                let headerText = format(dateObj, "EEEE, d 'de' MMMM", { locale: es })
                if (date === todayStr) headerText = 'Hoy'
                if (date === yesterdayStr) headerText = 'Ayer'
                headerText = headerText.charAt(0).toUpperCase() + headerText.slice(1)
                const sortedTxs = [...grouped[date]].sort((a, b) => {
                    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0
                    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0
                    return timeB - timeA
                })
                return { date, transactions: sortedTxs, headerText }
            })
    }, [filteredTransactions])


    // Lista plana — scroll nativo del shell (app-main-scroll)




    return (
        <PullToRefresh onRefresh={async () => {
            await queryClient.invalidateQueries({ queryKey: ['transactions', mode], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats', mode] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview', mode] })
            await queryClient.invalidateQueries({ queryKey: ['accounts'] })
            refetch()
        }}>
            <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6">
                {/* Mobile Actions Modal */}
            <Modal
                isOpen={showMobileMenu}
                onClose={() => setShowMobileMenu(false)}
                title="Gestión de Datos"
            >
                <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 gap-3">
                        <Button
                            onClick={() => {
                                handleExportPDF()
                                setShowMobileMenu(false)
                            }}
                            variant="outline"
                            className="flex flex-col gap-2 h-auto py-4 text-red-600 border-red-200 bg-red-50 dark:bg-red-900/10"
                        >
                            <FileText size={24} />
                            <span>PDF</span>
                        </Button>
                        <Button
                            onClick={() => {
                                handleExportExcel()
                                setShowMobileMenu(false)
                            }}
                            variant="outline"
                            className="flex flex-col gap-2 h-auto py-4 text-green-600 border-green-200 bg-green-50 dark:bg-green-900/10"
                        >
                            <Download size={24} />
                            <span>Excel</span>
                        </Button>
                    </div>
                    {!isPremium && (
                        <p className="text-[11px] leading-snug text-gray-500 dark:text-gray-400">{getExportFreeTierMessage()}</p>
                    )}

                    {/* Import - Available to Everyone */}
                    <Button
                        onClick={() => {
                            setIsImportModalOpen(true)
                            setShowMobileMenu(false)
                        }}
                        variant="outline"
                        className="w-full justify-start gap-3 h-12 text-blue-600 border-blue-200 bg-blue-50 dark:bg-blue-900/10"
                    >
                        <Upload size={20} />
                        Importar desde CSV
                    </Button>
                </div>
            </Modal>

            <div className="space-y-4 sm:space-y-6">
            {/* --- HEADER & UNIFIED CONTROL BAR --- */}
            <div className="flex flex-col gap-4 sm:gap-5">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
                                <TrendingUp className="text-emerald-600 dark:text-emerald-400" size={22} />
                            </div>
                            Movimientos
                            <InfoBadge
                                title="Tus Movimientos"
                                description="El corazón de tu contabilidad. Aquí puedes registrar, editar y categorizar cada centavo que entra o sale."
                                bulletPoints={[
                                    "Ventana de Edición (45 días): Puedes modificar o eliminar cualquier gasto o ingreso durante sus primeros 45 días.",
                                    "Sellado Histórico (Audit Lock): Pasados los 45 días, los movimientos se sellan (🔒) automáticamente para garantizar que tus balances y patrimonio histórico nunca se descuadren.",
                                    "Seguridad en Pareja: En cuentas mancomunadas, los movimientos personales de tu pareja son de solo lectura para evitar desconfiguraciones accidentales.",
                                    "Filtros y Multimoneda: Busca por descripción, categoría, fechas o visualiza en diferentes divisas sin alterar tipos de cambio."
                                ]}
                                icon={HelpCircle}
                                className="mt-1"
                            />
                        </h1>
                        <p className="text-gray-400 dark:text-gray-500 text-sm mt-0.5">
                            Tu historial financiero en tiempo real. 💸
                        </p>
                    </div>

                    {/* Mobile Menu Action */}
                    <div className="md:hidden">
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowMobileMenu(true)}
                            className="bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 rounded-xl"
                        >
                            <MoreHorizontal size={20} />
                        </Button>
                    </div>

                    {/* Desktop Actions */}
                    <div className="hidden md:flex flex-wrap justify-end gap-2 items-center max-w-md">
                        <Button onClick={handleExportPDF} variant="outline" size="sm" className="h-9 px-4 rounded-xl border-gray-100 dark:border-white/5 bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 font-bold text-xs">
                            <FileText size={14} className="mr-2" /> PDF
                        </Button>
                        <Button onClick={handleExportExcel} variant="outline" size="sm" className="h-9 px-4 rounded-xl border-gray-100 dark:border-white/5 bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 font-bold text-xs">
                            <Download size={14} className="mr-2" /> Excel
                        </Button>
                        <Button onClick={() => setIsImportModalOpen(true)} variant="outline" size="sm" className="h-9 px-4 rounded-xl border-gray-100 dark:border-white/5 bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 font-bold text-xs">
                            <Upload size={14} className="mr-2" /> Importar
                        </Button>
                    </div>
                </div>

                {/* Vista: moneda + personal/familiar — un solo bloque, sin saturar */}
                <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm p-3 shadow-sm">
                    <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2.5 px-0.5">Vista</p>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-2 sm:gap-3">
                        <div className="bg-gray-100/80 dark:bg-slate-800/80 p-1 rounded-xl flex gap-1 flex-wrap justify-center w-full sm:w-auto">
                            {availableCurrencies.map((curr) => (
                                <button
                                    key={curr}
                                    onClick={() => setViewCurrency(curr)}
                                    className={`flex-1 sm:flex-none min-w-0 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${viewCurrency === curr
                                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm ring-1 ring-black/5'
                                        : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
                                        }`}
                                >
                                    {curr === 'all' ? 'Todas' : curr}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>


            {/* Saldos: colapsables en móvil para priorizar la lista */}
            <div className="mb-1 hidden md:block">
                <section aria-label="Saldos de cuentas">
                    <AccountBalanceHeader />
                </section>
            </div>
            <div className="md:hidden mb-1">
                <button
                    type="button"
                    onClick={() => setShowBalancesMobile(v => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-2xl border border-gray-100/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm"
                    aria-expanded={showBalancesMobile}
                >
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-2">
                        <Sparkles size={14} className="text-emerald-500/90" />
                        Saldos en tiempo real
                    </span>
                    <ChevronDown
                        size={18}
                        className={`text-gray-400 dark:text-gray-500 transition-transform ${showBalancesMobile ? 'rotate-180' : ''}`}
                    />
                </button>
                {showBalancesMobile && (
                    <section aria-label="Saldos de cuentas" className="mt-2">
                        <AccountBalanceHeader />
                    </section>
                )}
            </div>

            {/* Resumen del periodo: secundario en móvil */}
            <div className="hidden md:block">
                <div className="flex items-center gap-3 py-3 px-4 rounded-2xl border border-gray-100/80 dark:border-slate-800/80 bg-gray-50/50 dark:bg-slate-900/40">
                    <div className="flex-1 flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider shrink-0">Ingresos</span>
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                            <PrivacyMask>{stats.income !== null ? formatExplicit(stats.income, exportCurrency) : '—'}</PrivacyMask>
                        </p>
                        <span className="text-[10px] font-semibold text-emerald-600/80 shrink-0">
                            +{stats.count > 0 ? Math.round((filteredTransactions.filter(t => t.type === 'income').length / stats.count) * 100) : 0}%
                        </span>
                    </div>
                    <div className="w-px h-5 bg-gray-200/80 dark:bg-slate-600/80" />
                    <div className="flex-1 flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider shrink-0">Gastos</span>
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                            <PrivacyMask>{stats.expense !== null ? formatExplicit(stats.expense, exportCurrency) : '—'}</PrivacyMask>
                        </p>
                        <span className="text-[10px] font-semibold text-rose-600/80 shrink-0">
                            -{stats.count > 0 ? Math.round((filteredTransactions.filter(t => t.type === 'expense').length / stats.count) * 100) : 0}%
                        </span>
                    </div>
                </div>
            </div>
            <div className="md:hidden">
                <button
                    type="button"
                    onClick={() => setShowStatsMobile(v => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-2xl border border-gray-100/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm"
                    aria-expanded={showStatsMobile}
                >
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200">Ingresos / Gastos</span>
                    <ChevronDown
                        size={18}
                        className={`text-gray-400 dark:text-gray-500 transition-transform ${showStatsMobile ? 'rotate-180' : ''}`}
                    />
                </button>
                {showStatsMobile && (
                    <div className="mt-2 flex items-center gap-3 py-2 px-3 rounded-2xl border border-gray-100/80 dark:border-slate-800/80 bg-gray-50/50 dark:bg-slate-900/40">
                        <div className="flex-1 flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider shrink-0">Ingresos</span>
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                <PrivacyMask>{stats.income !== null ? formatExplicit(stats.income, exportCurrency) : '—'}</PrivacyMask>
                            </p>
                        </div>
                        <div className="w-px h-5 bg-gray-200/80 dark:bg-slate-600/80" />
                        <div className="flex-1 flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider shrink-0">Gastos</span>
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                <PrivacyMask>{stats.expense !== null ? formatExplicit(stats.expense, exportCurrency) : '—'}</PrivacyMask>
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* Buscar y filtrar: agrupado, mismo lenguaje visual */}
            <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm p-2 sm:p-3 shadow-sm">
                <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2.5 px-0.5">Buscar y filtrar</p>
                <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder={isMobile ? 'Buscar por descripción...' : 'Buscar por descripción o categoría...'}
                            className="w-full pl-9 pr-9 h-11 bg-gray-100/50 dark:bg-slate-800/50 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all dark:text-white border-none"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value)
                                if (e.target.value.length > 2) checkMission('FILTER_TRANSACTIONS')
                            }}
                        />
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200/50 dark:hover:bg-slate-700/50 transition-colors"
                                aria-label="Limpiar búsqueda"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    {/* Filter & Type Controls Line */}
                    <div className="flex gap-2 items-center">
                        <div className="bg-gray-100/50 dark:bg-slate-800/50 p-1 rounded-xl flex gap-1 flex-1 sm:flex-none">
                            {['all', 'income', 'expense'].map((type) => (
                                <button
                                    key={type}
                                    onClick={() => {
                                        setTypeFilter(type as any)
                                        checkMission('FILTER_TRANSACTIONS')
                                    }}
                                    className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${typeFilter === type
                                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm ring-1 ring-black/5'
                                        : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                                        }`}
                                >
                                    {type === 'all' ? 'Todos' : type === 'income' ? 'Ingresos' : 'Gastos'}
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={() => {
                                setIsFiltersOpen(!isFiltersOpen)
                                checkMission('FILTER_TRANSACTIONS')
                            }}
                            className={`h-11 w-11 flex items-center justify-center rounded-xl transition-all flex-shrink-0 ${isFiltersOpen || dateRange.start ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'bg-gray-100/50 dark:bg-slate-800/50 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'}`}
                        >
                            <Filter size={18} />
                        </button>
                    </div>
                    </div>

                {/* Date Filters & User Drawer (Integrated) */}
                {(isFiltersOpen || dateRange.start || userIdFilter !== 'all') && (
                    <div className="flex flex-col gap-3 pt-2 animate-in slide-in-from-top-2 duration-300">
                        {/* Users Filter (Only visible in Joint Mode) */}
                        {mode === 'joint' && profiles && profiles.length > 0 && (
                            <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest shrink-0">Usuario:</span>
                                <div className="flex gap-1">
                                    <button
                                        onClick={() => setUserIdFilter('all')}
                                        className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${userIdFilter === 'all' ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 ring-1 ring-indigo-500/20' : 'bg-gray-100/50 dark:bg-slate-800/50 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                    >
                                        Todos
                                    </button>
                                    {profiles.map(p => (
                                        <button
                                            key={p.id}
                                            onClick={() => setUserIdFilter(p.id)}
                                            className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${userIdFilter === p.id ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 ring-1 ring-indigo-500/20' : 'bg-gray-100/50 dark:bg-slate-800/50 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                        >
                                            {p.full_name?.split(' ')[0] || (p.id === authUser?.id ? 'Yo' : 'Socio')}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className="flex flex-col sm:flex-row gap-2">
                        <div className="grid grid-cols-2 gap-2 flex-1">
                            <div className="relative group">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-gray-400 uppercase pointer-events-none">Desde</span>
                                <input
                                    type="date"
                                    value={dateRange.start}
                                    onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                                    className="w-full pl-12 h-9 bg-gray-100/50 dark:bg-slate-800/50 border-none rounded-xl text-xs text-gray-600 dark:text-gray-300 focus:ring-0"
                                />
                            </div>
                            <div className="relative group">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-gray-400 uppercase pointer-events-none">Hasta</span>
                                <input
                                    type="date"
                                    value={dateRange.end}
                                    onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                                    className="w-full pl-12 h-9 bg-gray-100/50 dark:bg-slate-800/50 border-none rounded-xl text-xs text-gray-600 dark:text-gray-300 focus:ring-0"
                                />
                            </div>
                        </div>
                        {(dateRange.start || dateRange.end) && (
                            <button
                                onClick={() => setDateRange({ start: '', end: '' })}
                                className="h-9 px-4 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/10 rounded-xl transition-colors uppercase tracking-widest"
                            >
                                Limpiar
                            </button>
                        )}
                        </div>
                    </div>
                )}
                </div>
            </div>

            {/* ──────────────────────────────────────────────────────────────────
                 HISTORIAL — lista plana estilo banco
                 · Sin virtualización: evita saltos / contenedores cortados en móvil
                 · Scroll nativo del shell (app-main-scroll)
                 · Ancho completo disponible, nada se trunca
            ────────────────────────────────────────────────────────────────── */}
            <div className="pb-4">
                {isLoading ? (
                    <div className="py-6 space-y-6">
                        <TransactionSkeleton />
                        <TransactionSkeleton />
                    </div>
                ) : filteredTransactions.length === 0 ? (
                    <div className="p-12 text-center text-gray-500 bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-gray-200 dark:border-slate-800">
                        No se encontraron transacciones.
                    </div>
                ) : (
                    <div className="space-y-6">
                        {dateGroups.map((group) => (
                            <div key={group.date}>
                                {/* ── Separador de día (estilo banco) ── */}
                                <div className="flex items-center gap-3 px-1 mb-2">
                                    <h3 className="text-[11px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.18em] whitespace-nowrap">
                                        {group.headerText}
                                    </h3>
                                    <div className="flex-1 h-px bg-gray-100 dark:bg-slate-800" />
                                    <span className="text-[9px] font-black text-blue-500 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full border border-blue-100 dark:border-blue-400/10 uppercase tracking-tight whitespace-nowrap">
                                        {group.transactions.length} mov{group.transactions.length !== 1 ? 's' : ''}
                                    </span>
                                </div>

                                {/* ── Tarjetas del día ── */}
                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-white/5 overflow-hidden shadow-sm">
                                    {group.transactions.map((transaction, idx) => {
                                        const isSelected = selectedIds.includes(transaction.id)
                                        const isExpanded = expandedId === transaction.id
                                        const isLast = idx === group.transactions.length - 1

                                        return (
                                            <div key={transaction.id}>
                                                <div className={`transition-colors duration-150 ${isSelected ? 'bg-blue-50 dark:bg-blue-900/20' : isExpanded ? 'bg-gray-50 dark:bg-slate-800/60' : 'hover:bg-gray-50 dark:hover:bg-slate-800/40'}`}>

                                                    {/* ── Fila principal ── */}
                                                    <div
                                                        onClick={() => setExpandedId(isExpanded ? null : transaction.id)}
                                                        className="flex items-center gap-3 px-4 py-3.5 cursor-pointer w-full"
                                                    >
                                                        {/* Avatar circular (inicial de descripción) */}
                                                        <div
                                                            className={`h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-black select-none
                                                                ${transaction.account?.color
                                                                    ? ''
                                                                    : transaction.type === 'income'
                                                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                                                        : 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-400'}`}
                                                            style={transaction.account?.color
                                                                ? { backgroundColor: `${transaction.account.color}22`, color: transaction.account.color }
                                                                : {}}
                                                        >
                                                            {transaction.description.charAt(0).toUpperCase()}
                                                        </div>

                                                        {/* Descripción + sub-info */}
                                                        <div className="flex-1 min-w-0">
                                                            <p className="font-semibold text-[14px] text-gray-900 dark:text-white leading-snug" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                                                                {transaction.description}
                                                            </p>
                                                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                                {transaction.created_at && (
                                                                    <>
                                                                        <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500">
                                                                            {formatTimeLocal(transaction.created_at)}
                                                                        </span>
                                                                        <span className="text-[10px] font-bold text-gray-400 dark:text-gray-600">·</span>
                                                                    </>
                                                                )}
                                                                <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                                                    {format(parseDateLocal(transaction.date || todayLocal()), "d 'de' MMM", { locale: es })}
                                                                </span>
                                                                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-600">·</span>
                                                                <span className="text-[11px] text-gray-400 dark:text-gray-500 truncate max-w-[120px]">
                                                                    {transaction.category?.name || 'General'}
                                                                </span>
                                                                {!isTransactionDateMutable(transaction.date) && (
                                                                    <span 
                                                                        title="Movimiento sellado por antigüedad (+45 días)"
                                                                        className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200/50 dark:border-amber-700/30"
                                                                    >
                                                                        <Lock size={10} /> Sellado
                                                                    </span>
                                                                )}
                                                                {(() => {
                                                                    const isOwn = !transaction.user_id || !authUser?.id || transaction.user_id === authUser.id
                                                                    const partnerProfile = profiles?.find(p => p.id === transaction.user_id)
                                                                    const ownerName = partnerProfile?.full_name?.split(' ')[0] || 'Socio'
                                                                    const myDisplayName = profile?.full_name?.split(' ')[0] || profiles?.find(p => p.id === authUser?.id)?.full_name?.split(' ')[0] || 'Tú'
                                                                    return mode === 'joint' && profiles && (
                                                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                                                            isOwn 
                                                                                ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' 
                                                                                : 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400'
                                                                        }`}>
                                                                            👤 {isOwn ? myDisplayName : ownerName}
                                                                        </span>
                                                                    )
                                                                })()}
                                                                {isSelected && (
                                                                    <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded-md">✓ Selec.</span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Monto + chevron */}
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <p className={`font-black text-[15px] tracking-tight whitespace-nowrap ${
                                                                transaction.type === 'income'
                                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                                    : 'text-gray-900 dark:text-white'
                                                            }`}>
                                                                {transaction.type === 'income' ? '' : '-'}<PrivacyMask>{formatExplicit(transaction.amount, transaction.currency as any)}</PrivacyMask>
                                                            </p>
                                                            <ChevronDown
                                                                size={15}
                                                                className={`text-gray-300 dark:text-gray-600 flex-shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* ── Detalle expandible ── */}
                                                    {isExpanded && (
                                                        <div className="px-4 pb-4 pt-1 animate-in slide-in-from-top-1 duration-200">
                                                            <div className="h-px w-full bg-gray-100 dark:bg-white/5 mb-4" />
                                                            <div className="grid grid-cols-2 gap-4 mb-4 text-[11px]">
                                                                <div className="space-y-1">
                                                                    <span className="block font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest text-[9px]">Método</span>
                                                                    <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-semibold">
                                                                        {transaction.account?.type === 'cash' ? <Wallet size={12} className="text-blue-500" /> : <CreditCard size={12} className="text-blue-500" />}
                                                                        {(() => {
                                                                            const isFamilyView = mode === 'joint'
                                                                            const isOtherMember = isFamilyView && authUser?.id && transaction.user_id !== authUser.id
                                                                            const isPersonalAccount = transaction.account && (transaction.account as any).is_shared === false
                                                                            if (isOtherMember && isPersonalAccount) return 'Cuenta personal'
                                                                            return transaction.account?.name || (transaction.payment_method === 'cash' ? 'Efectivo' : 'Tarjeta / Banco')
                                                                        })()}
                                                                    </div>
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <span className="block font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest text-[9px]">Fecha Exacta</span>
                                                                    <div className="text-gray-700 dark:text-gray-300 font-semibold">
                                                                        {format(parseDateLocal(transaction.date || todayLocal()), "d 'de' MMMM, yyyy", { locale: es })}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="bg-gray-50 dark:bg-slate-800/60 rounded-xl p-3 mb-4 border border-gray-100 dark:border-white/5 flex items-center gap-4 text-[10px] font-semibold">
                                                                <span className="text-gray-500">✨ Creado: {new Date(transaction.created_at || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                                {transaction.updated_at && new Date(transaction.updated_at).getTime() - new Date(transaction.created_at || '').getTime() > 5000 && (
                                                                    <span className="text-blue-500">📝 Editado</span>
                                                                )}
                                                            </div>
                                                            {(() => {
                                                                const isOwn = !transaction.user_id || !authUser?.id || transaction.user_id === authUser.id
                                                                const partnerProfile = profiles?.find(p => p.id === transaction.user_id)
                                                                const ownerName = partnerProfile?.full_name?.split(' ')[0] || 'tu pareja'
                                                                const isLocked = !isTransactionDateMutable(transaction.date)

                                                                if (!isOwn) {
                                                                    return (
                                                                        <div className="flex items-center justify-center gap-2 py-2.5 px-3 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-purple-700 dark:text-purple-300 text-xs font-medium">
                                                                            <span className="text-sm">🔒</span>
                                                                            <span>Movimiento registrado por <strong>{ownerName}</strong> (Solo lectura)</span>
                                                                        </div>
                                                                    )
                                                                }

                                                                if (isLocked) {
                                                                    return (
                                                                        <div className="flex items-start gap-2.5 py-2.5 px-3.5 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-700/40 rounded-xl text-amber-800 dark:text-amber-300 text-xs leading-relaxed">
                                                                            <Lock size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                                                            <div>
                                                                                <strong className="font-bold block text-amber-900 dark:text-amber-200">Historial Protegido (+45 días)</strong>
                                                                                <span>Para garantizar la exactitud de tus balances y reportes contables pasados, los movimientos con más de 45 días de antigüedad quedan sellados contra modificaciones.</span>
                                                                            </div>
                                                                        </div>
                                                                    )
                                                                }

                                                                return (
                                                                    <div className="flex gap-2">
                                                                        <Button
                                                                            onClick={() => handleEdit(transaction)}
                                                                            variant="outline"
                                                                            className="flex-1 h-10 text-[10px] font-black uppercase tracking-widest bg-white dark:bg-slate-900 border-gray-100 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl"
                                                                        >
                                                                            <Edit size={14} className="mr-2" /> Editar
                                                                        </Button>
                                                                        <Button
                                                                            onClick={() => handleDelete(transaction.id)}
                                                                            variant="outline"
                                                                            className="flex-1 h-10 text-[10px] font-black uppercase tracking-widest bg-rose-50 dark:bg-rose-900/10 border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/20 rounded-xl"
                                                                        >
                                                                            <Trash2 size={14} className="mr-2" /> Eliminar
                                                                        </Button>
                                                                    </div>
                                                                )
                                                            })()}
                                                        </div>
                                                    )}

                                                    {/* Divider entre items del mismo día (excepto el último) */}
                                                    {!isLast && !isExpanded && (
                                                        <div className="mx-4 h-px bg-gray-100 dark:bg-white/5" />
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            </div>

            {/* Bulk Actions Bar */}
            {
                selectedIds.length > 0 && (
                    <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 w-[90%] md:w-auto min-w-[300px] bg-gray-900 dark:bg-slate-800 text-white border border-gray-700 dark:border-slate-700 px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between md:justify-center gap-4 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
                        <div className="flex items-center gap-2">
                            <div className="bg-blue-600 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                                {selectedIds.length}
                            </div>
                            <span className="font-medium text-sm hidden sm:inline">seleccionados</span>
                        </div>

                        <div className="h-6 w-[1px] bg-gray-700 dark:bg-gray-600 hidden sm:block" />

                        <div className="flex items-center gap-1 sm:gap-2">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleBulkDelete}
                                className="text-red-400 hover:text-red-300 hover:bg-white/10 dark:text-red-400 dark:hover:bg-white/5 h-9"
                            >
                                <Trash2 size={16} className="sm:mr-2" />
                                <span className="hidden sm:inline">Eliminar</span>
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    const newCat = prompt('Ingresa el ID de la categoría:')
                                    if (newCat) handleBulkCategory(newCat)
                                }}
                                className="text-gray-300 hover:text-white hover:bg-white/10 dark:text-gray-300 dark:hover:bg-white/5 h-9"
                            >
                                <Edit size={16} className="sm:mr-2" />
                                <span className="hidden sm:inline">Categorizar</span>
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedIds([])}
                                className="text-gray-400 hover:text-white rounded-full w-8 h-8 p-0"
                            >
                                <span className="text-lg">×</span>
                            </Button>
                        </div>
                    </div>
                )
            }
            {/* Import Modal */}
            <Modal
                title="Importar Transacciones"
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
            >
                <CSVImporter
                    onImportComplete={async () => {
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                        refetch()
                        setIsImportModalOpen(false)
                    }}
                    onClose={() => setIsImportModalOpen(false)}
                />
            </Modal>

            {/* Edit Modal */}
            <Modal
                title="Editar Transacción"
                isOpen={isEditModalOpen}
                closeOnBackdropClick={false}
                onClose={() => setIsEditModalOpen(false)}
                maxWidth="4xl"
            >
                {editingTransaction && (
                    <TransactionForm
                        initialData={{
                            id: editingTransaction.id,
                            description: editingTransaction.description,
                            amount: editingTransaction.amount,
                            date: editingTransaction.date,
                            type: editingTransaction.type,
                            category_id: editingTransaction.category_id,
                            currency: editingTransaction.currency || 'PEN',
                            exchange_rate: editingTransaction.exchange_rate || 1,
                            payment_method: editingTransaction.payment_method || 'card',
                            account_id: editingTransaction.account_id,
                            document_type: (editingTransaction.document_type as 'boleta' | 'factura' | 'none') || 'none',
                            document_number: editingTransaction.document_number,
                            ruc: editingTransaction.ruc,
                            is_declared: editingTransaction.is_declared
                        }}
                        onSuccess={async () => {
                            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                            await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                            refetch()
                            setIsEditModalOpen(false)
                        }}
                        onCancel={() => setIsEditModalOpen(false)}
                    />
                )}
            </Modal>
        </div>
        </PullToRefresh>
    )
}
