import { useState, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, TrendingUp, TrendingDown, Download, Upload, FileText, Filter, Edit, Trash2, MoreHorizontal, Wallet, CreditCard, Check, X, PieChart, Lock } from 'lucide-react'
import { useVirtualizer, measureElement } from '@tanstack/react-virtual'
import { transactionService } from '../../services/transactions'
import { useAuth } from '../../context/AuthContext'
import type { Transaction, CurrencyCode } from '../../types'
import { Card } from '../components/Card'
import { ScreenHeader } from '../components/ScreenHeader'
import { ListRow } from '../components/ListRow'

import { useCurrency, getCurrencySymbol, convertAmount } from '../../context/CurrencyContext'
import { PrivacyMask } from '../../components/ui/PrivacyMask'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { CSVImporter } from '../../components/tools/CSVImporter'
import { useProfile } from '../../context/ProfileContext'
import { exportToExcel } from '../../components/dashboard/exportUtils'
import { generatePDFReport } from '../../utils/pdfGenerator'
import { TransactionForm } from '../../components/transactions/TransactionForm'
import toast from 'react-hot-toast'
import { useGamification } from '../../features/gamification/context/GamificationContext'
import { SwipeableItem } from '../../components/ui/SwipeableItem'
import { TransactionSkeleton } from '../../components/skeletons/TransactionSkeleton'
import { useAccounts } from '../../hooks/useAccounts'
import { useTransactions } from '../../hooks/useTransactions'
import { useDebounce } from '../../hooks/useDebounce'
import { parseDateLocal, todayLocal, formatTimeLocal } from '../../utils/dateParser'
import { roundToCent } from '../../utils/math'

import { useAccountProfiles } from '../../hooks/useJointAccount'
import { useTransactionsRealtime } from '../../hooks/useTransactionsRealtime'
import { isIOS } from '../../utils/device'
import { filterTransactionsForFreeExport, getExportFreeTierMessage } from '../../utils/exportFreeTier'
import { isTransactionDateMutable, transactionMutationWindowHint } from '@/utils/transactionMutationWindow'
import { useWorld } from '@/context/WorldContext'
import { usePlatform } from '@/context/PlatformContext'

export default function TransactionsNext() {
    const { formatExplicit, rates } = useCurrency()
    const { user: authUser } = useAuth()
    const { isPremium, profile } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const { checkMission } = useGamification()
    const { mode, toWorldPath } = useWorld()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { accounts } = useAccounts(mode)
    const location = useLocation()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { data: transactions = [], isLoading, refetch } = useTransactions({ limit: 0, world: mode })

    const [searchTerm, setSearchTerm] = useState('')
    const debouncedSearch = useDebounce(searchTerm, 300)
    const [expandedId, setExpandedId] = useState<string | null>(null)
    const [isImportModalOpen, setIsImportModalOpen] = useState(false)
    const [showMobileMenu, setShowMobileMenu] = useState(false)
    const [isFiltersOpen, setIsFiltersOpen] = useState(false)

    // Edit State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)

    // Bulk selection state
    const [selectedIds, setSelectedIds] = useState<string[]>([])
    const [moodMap, setMoodMap] = useState<Record<string, string>>({})

    const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all')
    const [dateRange, setDateRange] = useState<{ start: string, end: string }>({ start: '', end: '' })
    const [categoryKeyFilter, setCategoryKeyFilter] = useState<'all' | '__uncategorized__' | string>('all')
    const [accountIdFilter, setAccountIdFilter] = useState<'all' | '__none__' | string>('all')
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'partner'>('all')

    // Por defecto mostrar 'Todas' las monedas para una bitácora cronológica completa
    const [viewCurrency, setViewCurrency] = useState<CurrencyCode | 'all'>('all')

    const isMobile = useMemo(() => {
        if (typeof navigator === 'undefined') return false
        return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
    }, [])
    /** Contexto al abrir Movs desde Vista general o Reportes (mes / rango) */
    const [navFilterHint, setNavFilterHint] = useState<{
        title: string
        subtitle?: string
        source: 'dashboard' | 'reports'
    } | null>(null)

    // Si la navegación trae una moneda específica en el estado, aplicarla
    useEffect(() => {
        if (location.state?.currency) {
            setViewCurrency(location.state.currency as CurrencyCode)
        }
    }, [location.state])

    // Mundo global: /transactions => personal | /joint/transactions => joint
    // Se sincroniza automáticamente vía WorldContext (useWorld), no hay estado local.
    useEffect(() => {
        setSelectedIds([])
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
            setNavFilterHint({
                title: 'Filtros desde reportes',
                subtitle: `${fr.dateStart} → ${fr.dateEnd}`,
                source: 'reports',
            })
            checkMission('FILTER_TRANSACTIONS')
        }
        if (state.type) setTypeFilter(state.type)
        if (!state.fromReports && state.month !== undefined && state.year !== undefined) {
            const start = new Date(state.year, state.month, 1)
            const end = new Date(state.year, state.month + 1, 0)
            setDateRange({
                start: format(start, 'yyyy-MM-dd'),
                end: format(end, 'yyyy-MM-dd')
            })
            setIsFiltersOpen(true)
            const monthTitle = format(start, 'MMMM yyyy', { locale: es })
            const capitalized = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1)
            const typePart =
                state.type === 'income' ? 'Ingresos' : state.type === 'expense' ? 'Gastos' : undefined
            setNavFilterHint({
                title: capitalized,
                subtitle: typePart,
                source: 'dashboard',
            })
            checkMission('FILTER_TRANSACTIONS')
        }
    }, [location])

    const clearNavFilterHint = () => {
        setNavFilterHint(null)
        setDateRange({ start: '', end: '' })
        setTypeFilter('all')
        setCategoryKeyFilter('all')
        setAccountIdFilter('all')
        navigate('.', { replace: true, state: null })
    }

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
            await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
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
            await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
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

    /** Deslizar → editar: confirmación como en eliminar (el botón Editar del panel no pasa por aquí). */
    const handleEditFromSwipe = (transaction: Transaction) => {
        if (!isTransactionDateMutable(transaction.date)) {
            toast.error(transactionMutationWindowHint())
            return
        }
        if (!confirm('¿Abrir el editor para modificar este movimiento?')) return
        handleEdit(transaction)
    }

    const filteredTransactions = useMemo(() => {
        const seenIds = new Set<string>()
        return transactions.filter((t: Transaction) => {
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

            let matchesOwner = true
            if (mode === 'joint' && ownerFilter !== 'all') {
                if (ownerFilter === 'mine') matchesOwner = t.user_id === authUser?.id
                if (ownerFilter === 'partner') matchesOwner = t.user_id !== authUser?.id
            }

            return matchesSearch && matchesType && matchesDate && matchesCategoryKey && matchesAccount && matchesOwner
        })
    }, [transactions, debouncedSearch, typeFilter, dateRange, viewCurrency, profile?.currency, categoryKeyFilter, accountIdFilter, ownerFilter, mode, authUser?.id])

    const exportCurrency = (viewCurrency === 'all' ? (profile?.currency || 'PEN') : viewCurrency) as CurrencyCode

    const transactionsForExport = useMemo(() => {
        if (viewCurrency !== 'all') return filteredTransactions
        const base = (profile?.currency || 'PEN') as CurrencyCode
        return filteredTransactions.map((t: Transaction) => ({
            ...t,
            amount: convertAmount(Number(t.amount), (t.currency || base) as CurrencyCode, base, rates)
        }))
    }, [filteredTransactions, viewCurrency, profile?.currency, rates])

    /** PDF/Excel: Premium = todo lo filtrado; Free = últimos 45 días dentro de ese conjunto. */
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
            .filter((t: Transaction) => t.type === 'income')
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0))
        const expense = roundToCent(filteredTransactions
            .filter((t: Transaction) => t.type === 'expense')
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0))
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
        transactions.forEach((t: Transaction) => { if (t.currency) currencies.add(t.currency) })
        accounts.forEach((a: any) => { if (a.currency) currencies.add(a.currency) })
        return Array.from(currencies) as (CurrencyCode | 'all')[]
    }, [transactions, profile?.currency, accounts])

    // Grupos por fecha para virtualización (todayLocal para headers)
    const dateGroups = useMemo(() => {
        const grouped = filteredTransactions.reduce((acc: Record<string, Transaction[]>, t: Transaction) => {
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

    /** 
     * Refactor: Flattening the list for individual virtualization.
     * This eliminates overlapping because the virtualizer now manages every single row independently.
     */
    const flatItems = useMemo(() => {
        const items: ({ type: 'header'; date: string; text: string; count: number } | { type: 'transaction'; transaction: Transaction })[] = []
        dateGroups.forEach(group => {
            items.push({ type: 'header', date: group.date, text: group.headerText, count: group.transactions.length })
            group.transactions.forEach(tx => {
                items.push({ type: 'transaction', transaction: tx })
            })
        })
        return items
    }, [dateGroups])

    /** Un solo scroll: <main id="app-main-scroll"> (evita scroll anidado en móvil / iOS) */
    const virtualizer = useVirtualizer({
        count: flatItems.length,
        getScrollElement: () => document.getElementById('app-main-scroll'),
        estimateSize: (index) => {
            const item = flatItems[index]
            if (item?.type === 'header') return 48
            // Base transaction height is 76px + 8px gap = 84px
            // If expanded, it grows by ~150px
            return item?.type === 'transaction' && expandedId === item.transaction.id ? 230 : 84
        },
        overscan: 5,
        measureElement,
    })

    useEffect(() => {
        virtualizer.measure()
    }, [expandedId, virtualizer])

    // iOS PWA: al volver al foco, remediar lista virtualizada (evita scroll/lista “muerta” sin reload completo)
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            requestAnimationFrame(() => {
                virtualizer.measure()
            })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [virtualizer])

    return (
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
                    {!isPremium && !hidePremiumLockUi && (
                        <p className="text-[11px] leading-snug text-gray-500 dark:text-gray-400">{getExportFreeTierMessage()}</p>
                    )}

                    {/* Import - Available to Everyone */}
                    <Button
                        onClick={() => {
                            setIsImportModalOpen(true)
                            setShowMobileMenu(false)
                        }}
                        variant="outline"
                        className="w-full justify-start gap-3 h-12 text-primary-600 border-primary-200 bg-primary-50 dark:bg-primary-900/10"
                    >
                        <Upload size={20} />
                        Importar desde CSV
                    </Button>

                    <Link
                        to={toWorldPath('/reports')}
                        onClick={() => setShowMobileMenu(false)}
                        className="w-full flex items-center justify-center gap-2 h-12 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-slate-900 text-sm font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                    >
                        <PieChart size={20} className="text-primary-600 dark:text-primary-400" />
                        Ver reportes completos
                    </Link>
                </div>
            </Modal>

            <div className="space-y-4 sm:space-y-6">
                <ScreenHeader 
                    title="Movimientos" 
                    subtitle="Tu historial financiero en tiempo real. 💸"
                    icon={<TrendingUp size={22} />}
                    actions={
                        <>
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
                                <Link
                                    to={toWorldPath('/reports')}
                                    className="inline-flex items-center h-9 px-4 rounded-xl border border-primary-200/70 dark:border-primary-500/25 bg-primary-50/80 dark:bg-primary-900/15 text-primary-700 dark:text-primary-300 font-bold text-xs hover:bg-primary-100/80 dark:hover:bg-primary-900/25 transition-colors"
                                >
                                    <PieChart size={14} className="mr-2 shrink-0" />
                                    Reportes
                                </Link>
                            </div>
                        </>
                    }
                />

                {navFilterHint && (
                    <div className="flex items-start gap-2 rounded-2xl border border-primary-200/60 dark:border-primary-500/25 bg-primary-50/70 dark:bg-primary-950/30 px-3 py-2.5">
                        <Filter size={16} className="text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" aria-hidden />
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-primary-900 dark:text-primary-100">
                                Mostrando: {navFilterHint.title}
                                {navFilterHint.subtitle ? (
                                    <span className="font-semibold text-primary-700/90 dark:text-primary-300/90">
                                        {' '}
                                        · {navFilterHint.subtitle}
                                    </span>
                                ) : null}
                            </p>
                            <p className="text-[10px] text-primary-800/70 dark:text-primary-200/60 mt-0.5">
                                {navFilterHint.source === 'reports'
                                    ? 'Desde reportes. Puedes afinar abajo en «Buscar y filtrar».'
                                    : 'Desde Vista general. Puedes afinar abajo en «Buscar y filtrar».'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={clearNavFilterHint}
                            className="shrink-0 rounded-lg p-1 text-primary-700 dark:text-primary-300 hover:bg-primary-100/80 dark:hover:bg-primary-900/40"
                            aria-label="Quitar filtro de navegación"
                        >
                            <X size={18} />
                        </button>
                    </div>
                )}

                {/* Vista: moneda + personal/familiar — un solo bloque, sin saturar */}
                {availableCurrencies.length > 2 || transactions.length > 0 || accounts.length > 0 ? (
                    <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm p-3.5 shadow-sm">
                        <div className="flex flex-col gap-4">
                            {/* Monedas */}
                            <div>
                                <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 px-0.5">Moneda</p>
                                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-0.5 px-0.5">
                                    {availableCurrencies.map((curr) => (
                                        <button
                                            key={curr}
                                            onClick={() => setViewCurrency(curr)}
                                            className={`flex-shrink-0 min-w-[64px] px-3 py-1.5 text-[11px] font-bold rounded-xl transition-all border shadow-sm ${viewCurrency === curr
                                                ? 'bg-primary-600 text-white border-primary-600 shadow-primary-500/20 ring-1 ring-primary-500/10'
                                                : 'bg-white dark:bg-slate-800 text-gray-400 dark:text-gray-500 border-gray-100 dark:border-white/5 hover:text-gray-600 dark:hover:text-gray-300'
                                                }`}
                                        >
                                            {curr === 'all' ? 'Todas' : curr}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Propietario (solo en Joint) */}
                            {mode === 'joint' && (
                                <div>
                                    <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 px-0.5">Propiedad (Dueño)</p>
                                    <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-0.5 px-0.5">
                                        {[
                                            { id: 'all', label: 'Todos' },
                                            { id: 'mine', label: profile?.full_name?.split(' ')[0] || 'Usuario' },
                                            { id: 'partner', label: profiles?.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || 'Socio' }
                                        ].map((own) => (
                                            <button
                                                key={own.id}
                                                onClick={() => setOwnerFilter(own.id as any)}
                                                className={`flex-shrink-0 min-w-[84px] px-4 py-1.5 text-[11px] font-bold rounded-xl transition-all border shadow-sm ${ownerFilter === own.id
                                                    ? 'bg-primary-600 text-white border-primary-600 shadow-primary-500/20 ring-1 ring-primary-500/10'
                                                    : 'bg-white dark:bg-slate-800 text-gray-400 dark:text-gray-500 border-gray-100 dark:border-white/5 hover:text-gray-600 dark:hover:text-gray-300'
                                                    }`}
                                            >
                                                {own.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : null}
            </div>

            {/* Resumen del periodo (filtros actuales) — bloque propio */}
            <div className="hidden md:block">
                <div className="flex items-center gap-3 rounded-2xl border border-gray-100/80 bg-gray-50/50 px-4 py-3 dark:border-slate-800/80 dark:bg-slate-900/40">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            Ingresos
                        </span>
                        <p className="min-w-0 truncate text-sm font-bold text-gray-900 dark:text-white">
                            <PrivacyMask>{stats.income !== null ? formatExplicit(stats.income, exportCurrency) : '—'}</PrivacyMask>
                        </p>
                        <span className="shrink-0 text-[10px] font-semibold text-emerald-600/80">
                            +{stats.count > 0 ? Math.round((filteredTransactions.filter((t: Transaction) => t.type === 'income').length / stats.count) * 100) : 0}%
                        </span>
                    </div>
                    <div className="h-5 w-px shrink-0 bg-gray-200/80 dark:bg-slate-600/80" />
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                            Gastos
                        </span>
                        <p className="min-w-0 truncate text-sm font-bold text-gray-900 dark:text-white">
                            <PrivacyMask>{stats.expense !== null ? formatExplicit(stats.expense, exportCurrency) : '—'}</PrivacyMask>
                        </p>
                        <span className="shrink-0 text-[10px] font-semibold text-rose-600/80">
                            -{stats.count > 0 ? Math.round((filteredTransactions.filter((t: Transaction) => t.type === 'expense').length / stats.count) * 100) : 0}%
                        </span>
                    </div>
                </div>
            </div>

            {/* Buscar y filtrar */}
            <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 bg-white/60 p-2 shadow-sm backdrop-blur-sm dark:bg-slate-900/60 sm:p-3">
                <p className="mb-2.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                    Buscar y filtrar
                </p>
                <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-500 transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder={isMobile ? 'Buscar por descripción...' : 'Buscar por descripción o categoría...'}
                            className="h-11 w-full rounded-xl border-none bg-gray-100/50 pl-9 pr-9 text-sm outline-none transition-all focus:ring-2 focus:ring-primary-500/20 dark:bg-slate-800/50 dark:text-white"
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
                                        ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm ring-1 ring-black/5'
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
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all ${isFiltersOpen || dateRange.start ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20' : 'bg-gray-100/50 text-gray-400 hover:text-gray-600 dark:bg-slate-800/50 dark:hover:text-gray-200'}`}
                        >
                            <Filter size={18} />
                        </button>
                    </div>
                    </div>

                {/* Date Filters Drawer (Integrated) */}
                {(isFiltersOpen || dateRange.start) && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1 animate-in slide-in-from-top-2 duration-300">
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
                )}
                </div>
            </div>

            {/* Historial: lista de movimientos — contenido principal */}
            <Card padding="none" className="overflow-hidden flex flex-col">
                {/* Lista: sin contenedor con altura fija + overflow propio; el scroll es solo el <main> */}
                <div className="relative pb-4">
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
                        <div
                            style={{
                                height: `${virtualizer.getTotalSize()}px`,
                                width: '100%',
                                position: 'relative',
                            }}
                        >
                            {virtualizer.getVirtualItems().map((virtualRow) => {
                                const item = flatItems[virtualRow.index]
                                if (!item) return null

                                if (item.type === 'header') {
                                    return (
                                        <div
                                            key={`header-${item.date}`}
                                            ref={virtualizer.measureElement}
                                            data-index={virtualRow.index}
                                            style={{
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                width: '100%',
                                                transform: `translateY(${virtualRow.start}px)`,
                                                zIndex: 20, /* Header stay on top during scroll transition */
                                            }}
                                            className="sticky top-[-1px] z-20"
                                        >
                                            <div className="py-2.5 sm:py-3 px-2 sm:px-4 flex items-center justify-between border-b border-gray-100/50 dark:border-white/[0.03] bg-gray-50/85 dark:bg-slate-950/85 backdrop-blur-md shadow-sm">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="h-1.5 w-1.5 rounded-full bg-primary-500 shadow-sm shadow-primary-500/40" />
                                                    <h3 className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">
                                                        {item.text}
                                                    </h3>
                                                </div>
                                                <div className="text-[9px] font-black text-primary-600 dark:text-primary-400 bg-primary-50/80 dark:bg-primary-900/40 px-2 py-0.5 rounded-lg border border-primary-100/80 dark:border-primary-400/10 uppercase tracking-tighter">
                                                    {item.count} movs
                                                </div>
                                            </div>
                                        </div>
                                    )
                                }

                                const transaction = item.transaction
                                const isSelected = selectedIds.includes(transaction.id)
                                const isExpanded = expandedId === transaction.id

                                return (
                                    <div
                                        key={transaction.id}
                                        ref={virtualizer.measureElement}
                                        data-index={virtualRow.index}
                                        style={{
                                            position: 'absolute',
                                            top: 0,
                                            left: 0,
                                            width: '100%',
                                            transform: `translateY(${virtualRow.start}px)`,
                                            padding: '0 8px 8px 8px', /* Better spacing between items */
                                        }}
                                    >
                                        <SwipeableItem
                                            mutationsDisabled={!isTransactionDateMutable(transaction.date)}
                                            onEdit={() => handleEditFromSwipe(transaction)}
                                            onDelete={() => handleDelete(transaction.id)}
                                        >
                                            <div
                                                className={`transition-all duration-300 bg-white dark:bg-slate-900 rounded-2xl shadow-sm overflow-hidden group/item border ${
                                                    isExpanded
                                                        ? 'border-primary-200/75 dark:border-primary-500/45 ring-1 ring-primary-500/20 shadow-md z-10 scale-[1.01]'
                                                        : 'border-gray-100 dark:border-slate-800/80 hover:border-gray-200 dark:hover:border-slate-700 hover:shadow-md'
                                                }`}
                                            >
                                                <ListRow
                                                    title={
                                                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                                                            <span className="truncate">{transaction.description}</span>
                                                            {isSelected && (
                                                                <div className="flex items-center gap-1.5 animate-in slide-in-from-left-2 duration-300">
                                                                    <div className="bg-primary-600 text-white rounded-full p-0.5 shadow-sm shadow-primary-500/20">
                                                                        <Check size={8} />
                                                                    </div>
                                                                    <span className="text-[9px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-tighter">Seleccionado</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    }
                                                    subtitle={
                                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                            {transaction.created_at && (
                                                                <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 tracking-tight">
                                                                    {formatTimeLocal(transaction.created_at)}
                                                                </span>
                                                            )}
                                                            <span className="bg-gray-50 dark:bg-slate-800/50 px-2 py-0.5 rounded-lg text-[10px] font-black text-gray-500 uppercase tracking-widest border border-gray-100 dark:border-white/5">
                                                                {transaction.category?.name || 'General'}
                                                            </span>
                                                            {!isTransactionDateMutable(transaction.date) && (
                                                                <span 
                                                                    title="Movimiento sellado por antigüedad (+45 días)"
                                                                    className="inline-flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-lg bg-amber-50/80 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200/50 dark:border-amber-700/30"
                                                                >
                                                                    <Lock size={9} /> SELLADO
                                                                </span>
                                                            )}
                                                            {mode === 'joint' && (
                                                                <span className="px-1.5 py-0.5 rounded-lg bg-indigo-50/80 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 text-[9px] font-black uppercase tracking-wider">
                                                                    {transaction.user_id === authUser?.id 
                                                                        ? (profile?.full_name?.split(' ')[0] || 'Usuario') 
                                                                        : (profiles?.find(p => p.id === transaction.user_id)?.full_name?.split(' ')[0] || 'Socio')}
                                                                </span>
                                                            )}
                                                            {moodMap[transaction.id] && (
                                                                <span className="text-xs filter drop-shadow-sm">
                                                                    {({ happy: '😊', excited: '🤩', neutral: '😐', stressed: '😫', sad: '😢' } as Record<string, string>)[moodMap[transaction.id]]}
                                                                </span>
                                                            )}
                                                        </div>
                                                    }
                                                    amount={
                                                        <span className={`font-black whitespace-nowrap text-[15px] tracking-tighter ${transaction.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-white'}`}>
                                                            {transaction.type === 'income' ? '+' : '-'}<PrivacyMask>{formatExplicit(transaction.amount, transaction.currency as any)}</PrivacyMask>
                                                        </span>
                                                    }
                                                    icon={
                                                        <div className="relative">
                                                            <div
                                                                className={`h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm transition-colors duration-300 ${transaction.account?.color ? '' : transaction.type === 'income' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-gray-50 border border-gray-100 text-gray-600 dark:bg-slate-800 dark:border-white/5 dark:text-gray-400'}`}
                                                                style={transaction.account?.color ? { backgroundColor: `${transaction.account.color}15`, color: transaction.account.color, borderColor: `${transaction.account.color}30`, borderWidth: '1px' } : {}}
                                                            >
                                                                {transaction.type === 'income' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                                                            </div>
                                                            {/* Mini Author Indicator (Alliance Mode) */}
                                                            {mode === 'joint' && transaction.user_id !== authUser?.id && (
                                                                <div 
                                                                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-indigo-600 border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-lg shadow-indigo-500/30 overflow-hidden animate-in zoom-in-50 duration-300"
                                                                    title={profiles?.find(p => p.id === transaction.user_id)?.full_name || 'Socio'}
                                                                >
                                                                    <span className="text-[8px] font-black text-white uppercase">
                                                                        {(profiles?.find(p => p.id === transaction.user_id)?.full_name || 'S')[0]}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    }
                                                    onClick={() => setExpandedId(isExpanded ? null : transaction.id)}
                                                    isActive={isExpanded}
                                                    hoverLift={false}
                                                    className={
                                                        isSelected
                                                            ? '!border-0 !shadow-none !rounded-none bg-primary-50/90 dark:bg-primary-900/25'
                                                            : '!border-0 !shadow-none !rounded-none bg-transparent'
                                                    }
                                                />

                                                {isExpanded && (
                                                    <div className="px-4 pb-4 pt-4 animate-in slide-in-from-top-2 duration-300 border-t border-gray-200/90 dark:border-slate-700/70 bg-gray-50 dark:bg-slate-950/95 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
                                                        <div className="grid grid-cols-2 gap-4 mb-5 text-[11px]">
                                                            <div className="space-y-1">
                                                                <span className="block font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Método</span>
                                                                <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-bold">
                                                                    {transaction.account?.type === 'cash' ? <Wallet size={12} className="text-primary-500" /> : <CreditCard size={12} className="text-primary-500" />}
                                                                    {(() => {
                                                                        const isJointWorld = mode === 'joint'
                                                                        const isOtherMember = isJointWorld && authUser?.id && transaction.user_id !== authUser.id
                                                                        const isPersonalAccount = transaction.account && (transaction.account as any).world === 'personal'
                                                                        if (isOtherMember && isPersonalAccount) return 'Cuenta personal'
                                                                        return transaction.account?.name || (transaction.payment_method === 'cash' ? 'Efectivo' : 'Tarjeta / Banco')
                                                                    })()}
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1">
                                                                <span className="block font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Fecha Exacta</span>
                                                                <div className="text-gray-700 dark:text-gray-300 font-bold flex items-center gap-1.5">
                                                                    <div className="h-1 w-1 rounded-full bg-gray-400" />
                                                                    {format(parseDateLocal(transaction.date || todayLocal()), "d 'de' MMMM, yyyy", { locale: es })}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="bg-white/80 dark:bg-slate-900/90 rounded-2xl p-3 mb-5 border border-gray-100/90 dark:border-white/[0.08] dark:shadow-sm">
                                                            <div className="flex items-center gap-4 text-[10px] font-bold">
                                                                <div className="flex items-center gap-1.5 text-gray-500">
                                                                    <span className="text-xs">✨</span>
                                                                    Creado: {new Date(transaction.created_at || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                </div>
                                                                {transaction.updated_at && new Date(transaction.updated_at).getTime() - new Date(transaction.created_at || '').getTime() > 5000 && (
                                                                    <div className="flex items-center gap-1.5 text-primary-500">
                                                                        <span className="text-xs">📝</span>
                                                                        Editado
                                                                    </div>
                                                                )}
                                                            </div>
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
                                            </div>
                                        </SwipeableItem>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </Card>

            {/* Bulk Actions Bar */}
            {
                selectedIds.length > 0 && (
                    <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 w-[90%] md:w-auto min-w-[300px] bg-gray-900 dark:bg-slate-800 text-white border border-gray-700 dark:border-slate-700 px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between md:justify-center gap-4 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
                        <div className="flex items-center gap-2">
                            <div className="bg-primary-600 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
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
    )
}
