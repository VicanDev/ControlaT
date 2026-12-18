import { useState, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { 
    FileText, 
    Briefcase, 
    CheckCircle, 
    AlertTriangle, 
    Edit2, 
    Check,
    ChevronLeft, 
    ChevronRight, 
    Building2,
    Calendar as CalendarIcon,
    TrendingUp, 
    TrendingDown, 
    Info,
    Download,
    HelpCircle,
    Users,
    UserCircle,
    ShieldCheck
} from 'lucide-react'
import { useCurrency, convertAmount, type CurrencyCode } from '../context/CurrencyContext'
import { transactionService } from '../services/transactions'
import type { Transaction } from '../types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { parseDateLocal } from '../utils/dateParser'
import { Button } from '../components/ui/Button'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { Modal } from '../components/ui/Modal'
import { TransactionForm } from '../components/transactions/TransactionForm'
import { useAccountProfiles } from '../hooks/useJointAccount'
import toast from 'react-hot-toast'
import { InfoBadge } from '../components/ui/InfoBadge'
import { exportForAccountant } from '../utils/exportForAccountant'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '../context/WorldContext'
import { useAuth } from '../context/AuthContext'
import { cn } from '@/lib/utils'

type TaxCenterVariant = 'default' | 'next'

export default function TaxCenter({ variant = 'default' }: { variant?: TaxCenterVariant }) {
    const isNext = variant === 'next'
    const { format: formatMoney, currency } = useCurrency()
    const queryClient = useQueryClient()
    const [loading, setLoading] = useState(true)
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [date, setDate] = useState(new Date())

    // Edit State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)

    // Detail View State
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
    const [detailTransaction, setDetailTransaction] = useState<Transaction | null>(null)

    const [exportLoading, setExportLoading] = useState(false)
    const [filter, setFilter] = useState<'all' | 'sales' | 'purchases'>('all')
    const { mode } = useWorld()
    const { user: authUser } = useAuth()
    const [identityFilter, setIdentityFilter] = useState<'all' | 'mine' | 'spouse' | 'shared'>('all')
    const { data: familyProfiles } = useAccountProfiles(authUser?.id)

    const loadData = useCallback(async (silent = false) => {
        if (!silent) setLoading(true)
        try {
            // ✅ WORLD AWARE: Load family transactions when in joint mode
            const data = await transactionService.getTransactionsByMonth(date, mode)
            const taxDocs = data.filter(t => t.document_type && t.document_type !== 'none')
            setTransactions(taxDocs)
        } catch (error) {
            console.error(error)
            if (!silent) toast.error('Error al cargar datos tributarios')
        } finally {
            if (!silent) setLoading(false)
        }
    }, [date, mode])

    useEffect(() => {
        void loadData()
    }, [loadData])

    // Carga diferida: alinear caché global de transacciones (otras pantallas / hooks)
    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['transactions'] })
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
    }, [queryClient])

    // iOS PWA: al volver a visible, refrescar lista del mes (carga directa, no useQuery en esta página)
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadData(true)
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [loadData])

    const handleDeclareAll = async () => {
        const undeclaredIds = transactions.filter(t => !t.is_declared).map(t => t.id)
        if (undeclaredIds.length === 0) return

        if (!confirm(`¿Marcar ${undeclaredIds.length} documentos como DECLARADOS?`)) return

        try {
            await transactionService.markAsDeclared(undeclaredIds)
            toast.success('Documentos actualizados correctamente')
            loadData()
        } catch (error) {
            toast.error('Error al declarar documentos')
        }
    }

    const handleDeclareOne = async (id: string) => {
        try {
            await transactionService.markAsDeclared([id])
            toast.success('Documento declarado')
            loadData()
        } catch (error) {
            toast.error('Error al declarar')
        }
    }

    const handleEdit = (tx: Transaction) => {
        setEditingTransaction(tx)
        setIsEditModalOpen(true)
    }

    const handleViewDetails = (tx: Transaction) => {
        setDetailTransaction(tx)
        setIsDetailModalOpen(true)
    }

    const handleExportForAccountant = async () => {
        setExportLoading(true)
        const t = toast.loading('Preparando exportación para contador…')
        try {
            const all = await transactionService.getTransactions(0)
            await exportForAccountant(all, currency, false)
            toast.success('Excel descargado. Listo para enviar a tu contador.', { id: t })
        } catch (err) {
            console.error(err)
            toast.error('Error al generar el archivo.', { id: t })
        } finally {
            setExportLoading(false)
        }
    }

    const filteredTransactions = transactions.filter(t => {
        if (filter === 'sales' && t.type !== 'income') return false
        if (filter === 'purchases' && t.type !== 'expense') return false

        if (mode === 'joint') {
            if (identityFilter === 'mine') return t.user_id === authUser?.id && t.world !== 'joint'
            if (identityFilter === 'spouse') return t.user_id !== authUser?.id && t.world !== 'joint'
            if (identityFilter === 'shared') return t.world === 'joint'
        }
        
        return true
    })

    const salesFiltered = filteredTransactions.filter(t => t.type === 'income')
    const purchasesFiltered = filteredTransactions.filter(t => t.type === 'expense')
    const undeclared = filteredTransactions.filter(t => !t.is_declared)

    const totalSales = salesFiltered.reduce((acc, curr) => {
        const txCurrency = (curr.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(Number(curr.amount), txCurrency, currency)
    }, 0)

    const totalPurchases = purchasesFiltered.reduce((acc, curr) => {
        const txCurrency = (curr.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(Number(curr.amount), txCurrency, currency)
    }, 0)

    const taxInfoBadge = (
        <InfoBadge
            title="Centro de Comprobantes Fiscales"
            description="Organiza, respalda y exporta tus facturas y boletas para que tu contador realice tus declaraciones sin errores."
            bulletPoints={[
                "Respaldo Digital: Almacena serie, número, identificación fiscal y montos de tus comprobantes físicos.",
                "Cotejo Tributario: Marca tus comprobantes como 'Revisados / Declarados' para no duplicar nada.",
                "Exportación para tu Contador: Descarga un Excel limpio y ordenado con 1 solo clic.",
                "Cero Complicaciones: ControlaT organiza tus datos para que el profesional contable haga los cálculos oficiales."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    const taxMonthPickerInner = (
        <div className="flex items-center gap-2 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md p-1.5 rounded-2xl shadow-sm border border-gray-100/50 dark:border-white/10">
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setDate(new Date(date.setMonth(date.getMonth() - 1)))}
                className="h-8 w-8 p-0 rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white"
            >
                <ChevronLeft size={16} />
            </Button>
            <div className="flex items-center gap-1.5 px-3 py-1 font-black text-xs text-gray-900 dark:text-white uppercase tracking-wider">
                <CalendarIcon size={14} className="text-indigo-600 dark:text-indigo-400" />
                <span>{format(date, 'MMMM yyyy', { locale: es })}</span>
            </div>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setDate(new Date(date.setMonth(date.getMonth() + 1)))}
                className="h-8 w-8 p-0 rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white"
            >
                <ChevronRight size={16} />
            </Button>
        </div>
    )

    const taxMonthPicker = (
        <div className="flex justify-center w-full">
            {taxMonthPickerInner}
        </div>
    )

    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 pb-24 animate-in fade-in duration-500">
            {isNext ? (
                <>
                    <ScreenHeader
                        title="Centro de Comprobantes"
                        subtitle="Respaldo de facturas, boletas y exportación para tu contador."
                        showBack
                        icon={<Briefcase size={20} strokeWidth={2.25} />}
                        actions={taxInfoBadge}
                    />
                    {taxMonthPicker}
                </>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 items-center gap-4 relative">
                    <div className="justify-self-start z-10">
                        <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-3">
                            <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-600/20">
                                <Briefcase size={20} />
                            </div>
                            <span className="hidden sm:inline">Centro de Comprobantes</span>
                            <span className="sm:hidden">Comprobantes</span>
                            {taxInfoBadge}
                        </h1>
                    </div>
                    <div className="justify-self-center w-full md:w-auto flex justify-center z-20">
                        {taxMonthPickerInner}
                    </div>
                    <div className="hidden md:block justify-self-end" />
                </div>
            )}

            {/* --- STATUS BANNER (Light & Clean) --- */}
            <div className={`rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 border transition-all ${undeclared.length === 0
                ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30'
                : 'bg-amber-50/50 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/30'
                }`}>
                <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${undeclared.length === 0
                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
                        : 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'
                        }`}>
                        {undeclared.length === 0 ? <CheckCircle size={20} /> : <AlertTriangle size={20} />}
                    </div>
                    <div>
                        <h3 className={`font-bold text-sm ${undeclared.length === 0 ? 'text-emerald-900 dark:text-emerald-300' : 'text-amber-900 dark:text-amber-300'}`}>
                            {undeclared.length === 0 ? 'Todo al día con tus Impuestos' : 'Comprobantes por cotejar'}
                        </h3>
                        <p className={`text-xs ${undeclared.length === 0 ? 'text-emerald-700 dark:text-emerald-400/70' : 'text-amber-700 dark:text-amber-400/70'}`}>
                            {undeclared.length === 0
                                ? 'Has cotejado y marcado todos tus comprobantes de este mes.'
                                : `Tienes ${undeclared.length} documento(s) pendientes de verificar con tu contador.`
                            }
                        </p>
                    </div>
                </div>
                {undeclared.length > 0 && (
                    <Button
                        size="sm"
                        onClick={handleDeclareAll}
                        className="w-full sm:w-auto bg-amber-500 hover:bg-amber-600 text-white border-none shadow-lg shadow-amber-500/20"
                    >
                        Marcar Todo como Cotejado
                    </Button>
                )}
            </div>

            {/* --- METRICS GRID (Glassmorphism & Gradients) --- */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. SALES */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-100 dark:border-white/5 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <TrendingUp size={48} className="text-emerald-500" />
                    </div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Ventas (Ingresos Facturados)</p>
                    <h3 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                        <PrivacyMask>{formatMoney(totalSales)}</PrivacyMask>
                    </h3>
                    <div className="mt-3 flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-lg">
                            {salesFiltered.length} docs
                        </span>
                        <span className="text-[10px] text-gray-400">registrados</span>
                    </div>
                </div>

                {/* 2. PURCHASES */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-100 dark:border-white/5 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <TrendingDown size={48} className="text-rose-500" />
                    </div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Compras (Gastos Facturados)</p>
                    <h3 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                        <PrivacyMask>{formatMoney(totalPurchases)}</PrivacyMask>
                    </h3>
                    <div className="mt-3 flex items-center gap-2">
                        <span className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 px-2 py-0.5 rounded-lg">
                            {purchasesFiltered.length} docs
                        </span>
                        <span className="text-[10px] text-gray-400">registrados</span>
                    </div>
                </div>

                {/* 3. RECONCILIATION STATUS */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-100 dark:border-white/5 shadow-sm relative overflow-hidden group">
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/50 to-blue-50/50 dark:from-indigo-900/10 dark:to-blue-900/10 pointer-events-none" />
                    <div className="relative z-10">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">
                                    Cotejo Tributario
                                </p>
                                <h3 className="text-2xl font-black tracking-tight text-indigo-600 dark:text-indigo-400">
                                    {transactions.length - undeclared.length} / {transactions.length}
                                </h3>
                            </div>
                            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
                                <ShieldCheck size={20} />
                            </div>
                        </div>
                        <div className="mt-3">
                            <span className={`text-[10px] font-black uppercase tracking-wider ${undeclared.length === 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                                {undeclared.length === 0 ? '100% Cotejado y Declarado' : `${undeclared.length} pendientes de cotejar`}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- JOINT IDENTITY CHIPS --- */}
            {mode === 'joint' && familyProfiles && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                    {[
                        { id: 'all', label: 'Todos', icon: Users },
                        { 
                            id: 'mine', 
                            label: authUser?.user_metadata?.full_name?.split(' ')[0] || 'Tú', 
                            icon: UserCircle 
                        },
                        { 
                            id: 'spouse', 
                            label: familyProfiles.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || 'Pareja', 
                            icon: Users 
                        },
                        { id: 'shared', label: 'Compartidos', icon: ShieldCheck },
                    ].map((btn) => (
                        <button
                            key={btn.id}
                            onClick={() => setIdentityFilter(btn.id as any)}
                            className={cn(
                                "flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all shrink-0",
                                identityFilter === btn.id
                                    ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20"
                                    : "bg-white dark:bg-slate-900 text-gray-500 dark:text-gray-400 border-gray-100 dark:border-white/5 hover:bg-gray-50"
                            )}
                        >
                            <btn.icon size={14} />
                            {btn.label}
                        </button>
                    ))}
                </div>
            )}

            {/* --- LIST CONTENT --- */}
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl rounded-3xl border border-gray-200/50 dark:border-white/10 shadow-sm overflow-hidden">
                {/* List Header & Filters */}
                <div className="p-4 border-b border-gray-100 dark:border-white/5 flex flex-col sm:flex-row justify-between items-center gap-4 bg-gray-50/30 dark:bg-slate-800/30">
                    <div className="flex items-center gap-2">
                        <FileText size={16} className="text-gray-400" />
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Movimientos Fiscales</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={handleExportForAccountant}
                            disabled={exportLoading}
                            className="text-xs font-bold gap-1.5"
                        >
                            <Download size={14} />
                            {exportLoading ? 'Preparando…' : 'Exportar para contador'}
                        </Button>
                        {/* Filter Tabs */}
                        <div className="flex bg-gray-200/50 dark:bg-slate-900/50 p-1 rounded-xl">
                        <button
                            onClick={() => setFilter('all')}
                            className={`px-4 py-1.5 text-[10px] font-bold rounded-lg transition-all ${filter === 'all' ? 'bg-white dark:bg-slate-800 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-500'}`}
                        >
                            TODOS
                        </button>
                        <button
                            onClick={() => setFilter('sales')}
                            className={`px-4 py-1.5 text-[10px] font-bold rounded-lg transition-all ${filter === 'sales' ? 'bg-white dark:bg-slate-800 shadow-sm text-emerald-600 dark:text-emerald-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-500'}`}
                        >
                            VENTAS
                        </button>
                        <button
                            onClick={() => setFilter('purchases')}
                            className={`px-4 py-1.5 text-[10px] font-bold rounded-lg transition-all ${filter === 'purchases' ? 'bg-white dark:bg-slate-800 shadow-sm text-rose-600 dark:text-rose-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-500'}`}
                        >
                            COMPRAS
                        </button>
                        </div>
                    </div>
                </div>

                {/* The List Logic */}
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                    {loading ? (
                        <div className="p-12 flex justify-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
                        </div>
                    ) : filteredTransactions.length === 0 ? (
                        <div className="p-16 text-center text-gray-400 flex flex-col items-center gap-3">
                            <Info size={32} className="opacity-20" />
                            <p className="text-sm">No hay comprobantes para este filtro.</p>
                            {mode === 'joint' && identityFilter !== 'all' && (
                                <Button variant="ghost" size="sm" onClick={() => setIdentityFilter('all')}>
                                    Ver todos los del equipo
                                </Button>
                            )}
                        </div>
                    ) : (
                        filteredTransactions.map(tx => (
                            <div
                                key={tx.id}
                                onClick={() => handleViewDetails(tx)}
                                className="group p-4 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer flex items-center justify-between gap-4"
                            >
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className={`h-10 w-10 rounded-xl flex-shrink-0 flex items-center justify-center ${tx.type === 'income'
                                        ? 'bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-rose-50 dark:bg-rose-900/10 text-rose-600 dark:text-rose-400'
                                        }`}>
                                        {tx.type === 'income' ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <p className="font-bold text-gray-900 dark:text-white text-sm truncate">
                                                {tx.description}
                                            </p>
                                            {mode === 'joint' && familyProfiles && (
                                                <span className={cn(
                                                    "text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-tighter shrink-0",
                                                    tx.world === 'joint' 
                                                        ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400"
                                                        : tx.user_id === authUser?.id
                                                            ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                                            : "bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400"
                                                )}>
                                                    {tx.world === 'joint' 
                                                        ? 'Compartida' 
                                                        : familyProfiles.find(p => p.id === tx.user_id)?.full_name?.split(' ')[0] || authUser?.user_metadata?.full_name?.split(' ')[0] || 'Tú'
                                                    }
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 uppercase">
                                                {tx.document_type || 'Doc'}
                                            </span>
                                            <span className="text-[10px] text-gray-300 dark:text-gray-600">•</span>
                                            <span className="text-[10px] text-gray-400">
                                                {format(parseDateLocal(tx.date), 'd MMM', { locale: es })}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="text-right flex-shrink-0">
                                    <p className={`font-black text-sm tracking-tight ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-white'
                                        }`}>
                                        {tx.type === 'income' ? '+' : '-'}<PrivacyMask>{formatMoney(tx.amount)}</PrivacyMask>
                                    </p>
                                    <div className="flex justify-end mt-1">
                                        {tx.is_declared ? (
                                            <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-500 uppercase tracking-wider">
                                                <CheckCircle size={10} /> Declarado
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1 text-[9px] font-bold text-amber-500 uppercase tracking-wider">
                                                <AlertTriangle size={10} /> Pendiente
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* --- EDIT MODAL (Functional Reuse) --- */}
            <Modal
                title="Editar Documento"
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
                        onSuccess={() => {
                            loadData()
                            setIsEditModalOpen(false)
                        }}
                        onCancel={() => setIsEditModalOpen(false)}
                    />
                )}
            </Modal>

            {/* --- DETAIL MODAL (Premium Style) --- */}
            <Modal
                title="Detalles del Comprobante"
                isOpen={isDetailModalOpen}
                onClose={() => setIsDetailModalOpen(false)}
            >
                {detailTransaction && (
                    <div className="space-y-6">
                        {/* Header Info */}
                        <div className="bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-900/30">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${detailTransaction.type === 'income' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
                                            <FileText size={20} />
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${detailTransaction.type === 'income' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'}`}>
                                            {detailTransaction.type === 'income' ? 'Venta' : 'Compra'}
                                        </span>
                                    </div>
                                    <h3 className="text-xl font-black text-gray-900 dark:text-white mb-1">
                                        {detailTransaction.description}
                                    </h3>
                                    <p className="text-sm text-gray-500 dark:text-slate-400">
                                        {format(parseDateLocal(detailTransaction.date), "d 'de' MMMM, yyyy", { locale: es })}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                                        <PrivacyMask>{formatMoney(detailTransaction.amount)}</PrivacyMask>
                                    </p>
                                    {detailTransaction.is_declared ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black uppercase tracking-wider mt-2">
                                            <CheckCircle size={12} /> Declarado
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black uppercase tracking-wider mt-2">
                                            <AlertTriangle size={12} /> Pendiente
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Fiscal Details Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-slate-700">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 block">
                                    Tipo de Comprobante
                                </label>
                                <p className="text-lg font-black text-gray-900 dark:text-white capitalize">
                                    {detailTransaction.document_type || 'No especificado'}
                                </p>
                            </div>

                            {detailTransaction.document_number && (
                                <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-slate-700">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 block">
                                        Serie - Número
                                    </label>
                                    <p className="text-lg font-black text-gray-900 dark:text-white font-mono">
                                        {detailTransaction.document_number}
                                    </p>
                                </div>
                            )}

                            {detailTransaction.ruc && (
                                <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-slate-700">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                                        <Building2 size={12} /> RUC Emisor
                                    </label>
                                    <p className="text-lg font-black text-gray-900 dark:text-white font-mono">
                                        {detailTransaction.ruc}
                                    </p>
                                </div>
                            )}

                            {detailTransaction.fiscal_social_reason && (
                                <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-slate-700 sm:col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 block">
                                        Razón Social
                                    </label>
                                    <p className="text-lg font-black text-gray-900 dark:text-white">
                                        {detailTransaction.fiscal_social_reason}
                                    </p>
                                </div>
                            )}

                            {detailTransaction.fiscal_emission_date && (
                                <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-slate-700 sm:col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                                        <CalendarIcon size={12} /> Fecha de Emisión del Comprobante
                                    </label>
                                    <p className="text-lg font-black text-gray-900 dark:text-white">
                                        {format(parseDateLocal(detailTransaction.fiscal_emission_date), "d 'de' MMMM, yyyy", { locale: es })}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                            <Button
                                variant="outline"
                                onClick={() => setIsDetailModalOpen(false)}
                                className="flex-1"
                            >
                                Cerrar
                            </Button>
                            {!detailTransaction.is_declared && (
                                <Button
                                    onClick={() => {
                                        handleDeclareOne(detailTransaction.id)
                                        setIsDetailModalOpen(false)
                                    }}
                                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                    <Check size={16} className="mr-2" /> Declarar
                                </Button>
                            )}
                            <Button
                                onClick={() => {
                                    setIsDetailModalOpen(false)
                                    handleEdit(detailTransaction)
                                }}
                                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
                            >
                                <Edit2 size={16} className="mr-2" /> Editar
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    )
}
