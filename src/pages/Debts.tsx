import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
    Plus,
    ArrowUpRight,
    ArrowDownRight,
    Search,
    SortAsc,
    SortDesc,
    Download,
    FileText,
    CalendarClock,
    MoreHorizontal,
    HelpCircle,
} from 'lucide-react'
import { Button } from '../components/ui/Button'
import { useCurrency, getCurrencySymbol } from '../context/CurrencyContext'
import { useProfile } from '../context/ProfileContext'
import { useAccountProfiles } from '../hooks/useJointAccount'
import { debtService } from '../services/debts'
import type { Debt } from '../types/debt'
import type { CurrencyCode } from '../types'
import toast from 'react-hot-toast'
import { openGoogleCalendarEvent } from '../utils/googleCalendar'
import { SmartDebtForm } from '../components/debts/SmartDebtForm'
import { useDebts } from '../hooks/useDebtsAndSubscriptions'
import { PaymentTimeline } from '../components/debts/PaymentTimeline'
import { Modal } from '../components/ui/Modal'
import type { DebtPayment } from '../services/debts'
import { generateDebtReport } from '../utils/debtPdfGenerator'
import { DebtItem } from '../components/debts/DebtItem'
import { DebtPaymentModal } from '../components/debts/DebtPaymentModal'
import { DebtPurposeModal } from '../components/debts/DebtPurposeModal'
import { TransactionForm } from '../components/transactions/TransactionForm'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { todayLocal } from '../utils/dateParser'
import { InfoBadge } from '../components/ui/InfoBadge'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '@/context/WorldContext'
import { cn } from '@/lib/utils'

type DebtsVariant = 'default' | 'next'

export default function Debts({ variant = 'default' }: { variant?: DebtsVariant }) {
    const isNext = variant === 'next'
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { formatExplicit, rates, currency: userCurrency } = useCurrency()
    const { checkMission } = useGamification()
    const { mode } = useWorld()

    const { data: debts = [], isLoading, refetch } = useDebts(mode)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingDebt, setEditingDebt] = useState<Debt | null>(null)


    // History Modal State
    const [historyModalOpen, setHistoryModalOpen] = useState(false)
    const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null)
    const [paymentHistory, setPaymentHistory] = useState<DebtPayment[]>([])
    const [loadingHistory, setLoadingHistory] = useState(false)

    // Search & Sort State
    const [searchTerm, setSearchTerm] = useState('')
    /** Por defecto: vencimiento más próximo primero (útil para pagar a tiempo). */
    const [sortBy, setSortBy] = useState<'amount_desc' | 'amount_asc' | 'date_asc' | 'date_desc'>('date_asc')
    const [identityFilter, setIdentityFilter] = useState<'all' | 'mine' | 'partner'>('all')
    const [showDebtsMobileMenu, setShowDebtsMobileMenu] = useState(false)

    // Payment Modal State
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
    const [debtForPayment, setDebtForPayment] = useState<Debt | null>(null)

    // Purpose Modal & Action State
    const [isPurposeModalOpen, setIsPurposeModalOpen] = useState(false)
    const [debtForPurpose, setDebtForPurpose] = useState<Debt | null>(null)
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false)
    const [prepopulatedTx, setPrepopulatedTx] = useState<any>(null)

    const queryClient = useQueryClient()
    const location = useLocation()

    // Mundo global:
    // - /debts => personal
    // - /joint/debts => mancomunado (family)
    useEffect(() => {
        setSelectedDebt(null)
        setHistoryModalOpen(false)
        setIsPaymentModalOpen(false)
        setDebtForPayment(null)
        setIsPurposeModalOpen(false)
        setDebtForPurpose(null)
        setIsTransactionModalOpen(false)
        setPrepopulatedTx(null)
    }, [mode])



    useEffect(() => {
        if (location.state?.openCreateModal) {
            setEditingDebt(null)
            setIsModalOpen(true)
            window.history.replaceState({}, document.title)
        }
        // Carga diferida: invalidar caché React Query de deudas tras primer paint
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['debts', mode] })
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

    // iOS PWA: al volver al foco, refrescar lista local (no depende de useDebts en esta página)
    // iOS PWA: al volver al foco
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void refetch()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [refetch])

    // --- MIGRACIÓN SILENCIOSA v3 (One-time per user) ---
    // Restaura deudas con world='joint' a 'personal' si el usuario ya no tiene pareja vinculada.
    useEffect(() => {
        if (!profile?.id || isLoading) return
        const MIGRATION_KEY = `controlat_debts_world_fix_v3_${profile.id}`
        if (localStorage.getItem(MIGRATION_KEY)) return

        void (async () => {
            try {
                await debtService.resetMyDebtsToPersonal()
                localStorage.setItem(MIGRATION_KEY, '1')
                void refetch()
            } catch (e) {
                console.error('[ControlaT] Error en migración silenciosa de deudas:', e)
            }
        })()
    }, [profile?.id, isLoading, refetch])



    // iOS PWA: historial de pagos abierto — refrescar al volver
    // Auto-scroll to section from Dashboard (Vista General)
    useEffect(() => {
        const hash = window.location.hash
        if (hash) {
            const id = hash.replace('#', '')
            let attempts = 0
            const tryScroll = () => {
                const element = document.getElementById(id)
                if (element) {
                    setTimeout(() => {
                        element.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }, 100)
                } else if (attempts < 10) {
                    attempts++
                    setTimeout(tryScroll, 200)
                }
            }
            tryScroll()
        }
    }, [])

    useEffect(() => {
        if (!isIOS() || !historyModalOpen || !selectedDebt?.id) return
        const debtId = selectedDebt.id
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void (async () => {
                setLoadingHistory(true)
                try {
                    const history = await debtService.getPaymentHistory(debtId)
                    setPaymentHistory(history)
                } catch (error) {
                    console.error('Error loading history:', error)
                } finally {
                    setLoadingHistory(false)
                }
            })()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [historyModalOpen, selectedDebt?.id])

    // Mapeo de propósitos para descripciones naturales
    const PURPOSE_LABELS: Record<string, string> = {
        education: 'Educación',
        investment: 'Inversión',
        emergency: 'Emergencia',
        consumo: 'Consumo',
        refinance: 'Refinanciamiento',
        operational: 'Gasto Operativo'
    }

    const handleCreateSuccess = (newDebt?: Debt) => {
        void refetch()
        queryClient.invalidateQueries({ queryKey: ['debts'] })
        queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
        queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
        queryClient.invalidateQueries({ queryKey: ['finance-overview'] })

        if (newDebt && !editingDebt) {
            checkMission('CREATE_DEBT') // Gamification Trigger

            // Fix: Solo preguntar motivo si la deuda es adqurida por el usuario (payable)
            if (newDebt.type === 'payable') {
                setDebtForPurpose(newDebt)
                setIsPurposeModalOpen(true)
            } else {
                toast.success('Préstamo registrado exitosamente')
            }
        } else {
            toast.success(editingDebt ? 'Actualización exitosa' : 'Registro exitoso')
        }
        setEditingDebt(null)
    }

    const myName = profile?.full_name?.split(' ')[0] || 'Tú'
    const partnerName = profiles?.find(p => p.id !== profile?.id)?.full_name?.split(' ')[0] || 'Pareja'

    const handleSelectPurpose = async (purpose: string, autoAction: boolean) => {
        if (!debtForPurpose) return

        try {
            // Update debt purpose
            await debtService.updateDebt(debtForPurpose.id, { purpose })
            toast.success('Propósito guardado')

            setIsPurposeModalOpen(false)

            if (autoAction) {
                // Determine suggested category based on purpose
                // In a real app we would query categories by name or tag

                setPrepopulatedTx({
                    description: `${PURPOSE_LABELS[purpose] || purpose}`,
                    amount: debtForPurpose.total_amount,
                    currency: debtForPurpose.currency,
                    type: 'expense',
                    date: todayLocal(),
                    account_id: debtForPurpose.account_id
                })
                setIsTransactionModalOpen(true)
            }
        } catch (error) {
            console.error('Error updating purpose:', error)
            toast.error('No se pudo guardar el propósito')
        }
    }

    const handleGoogleCalendarSync = (debt: Debt) => {
        if (!debt.due_date) {
            toast.error('Esta deuda no tiene fecha de vencimiento configurada.')
            return
        }
        const remaining = debt.total_amount - (debt.paid_amount || 0)
        openGoogleCalendarEvent({
            title: `[ControlaT] ${debt.type === 'payable' ? 'Pagar a' : 'Cobrar a'} ${debt.person}`,
            details: `Concepto: ${debt.description || 'Sin descripción'}\nMonto pendiente: ${formatExplicit(remaining, (debt.currency || 'PEN') as CurrencyCode)}\nMonto total: ${formatExplicit(debt.total_amount, (debt.currency || 'PEN') as CurrencyCode)}\nRegistrado en ControlaT.`,
            startDate: debt.due_date,
            isAllDay: true
        })
        toast.success(`Abriendo Google Calendar para ${debt.person} 📅`)
    }

    const handleExportPDF = () => {
        try {
            generateDebtReport(debts, userCurrency as CurrencyCode, rates)
            toast.success('Reporte PDF generado 📄')
        } catch (error) {
            console.error(error)
            toast.error('Error al generar PDF')
        }
    }

    const handleExportExcel = async () => {
        try {
            const ExcelJS = await import('exceljs')
            const workbook = new ExcelJS.Workbook()
            const worksheet = workbook.addWorksheet('Deudas y Préstamos')

            // Header styling
            worksheet.columns = [
                { header: 'Persona', key: 'person', width: 25 },
                { header: 'Tipo', key: 'type', width: 20 },
                { header: 'Concepto', key: 'description', width: 30 },
                { header: 'Total', key: 'total', width: 12 },
                { header: 'Pagado', key: 'paid', width: 12 },
                { header: 'Pendiente', key: 'pending', width: 12 },
                { header: 'Moneda', key: 'currency', width: 10 },
                { header: 'Estado', key: 'status', width: 15 },
                { header: 'Vencimiento', key: 'due_date', width: 15 }
            ]

            // Style header row
            const headerRow = worksheet.getRow(1)
            headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
            headerRow.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF4F46E5' } // Indigo-600
            }
            headerRow.alignment = { vertical: 'middle', horizontal: 'center' }

            // Add data
            processedDebts.forEach(d => {
                worksheet.addRow({
                    person: d.person,
                    type: d.type === 'payable' ? 'Deuda (Debo)' : 'Préstamo (Me deben)',
                    description: d.description || '-',
                    total: Number(d.total_amount),
                    paid: Number(d.paid_amount || 0),
                    pending: Number(d.total_amount - (d.paid_amount || 0)),
                    currency: d.currency || 'PEN',
                    status: d.status === 'paid' ? 'Pagado' : (d.status === 'active' ? 'Activo' : 'Pendiente'),
                    due_date: d.due_date || '-'
                })
            })

            // Format number columns with currency symbols conditionally
            worksheet.eachRow((row, rowNumber) => {
                if (rowNumber > 1) {
                    const symbol = getCurrencySymbol(row.getCell('currency').value as any)

                    // Total, Paid, Pending columns
                    const moneyCols = ['total', 'paid', 'pending']
                    moneyCols.forEach(col => {
                        const cell = row.getCell(col)
                        cell.value = Number(cell.value)
                        cell.numFmt = `"${symbol}" #,##0.00`
                    })
                }
            })

            // Generate file
            const buffer = await workbook.xlsx.writeBuffer()
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = `ControlaT_Deudas_${todayLocal()}.xlsx`
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            URL.revokeObjectURL(url)

            toast.success('Exportado a Excel Professional 📊')
        } catch (error) {
            console.error(error)
            toast.error('Error al exportar a Excel')
        }
    }

    const processedDebts = debts
        .filter(debt => {
            // 1. World Isolation Filter
            // Modo personal: solo las deudas propias.
            if (mode === 'personal' && debt.user_id !== profile?.id) return false;
            
            // 2. Identity / Origin Filter (modo mancomunado)
            if (mode === 'joint' && identityFilter !== 'all') {
                if (identityFilter === 'mine' && debt.user_id !== profile?.id) return false;
                if (identityFilter === 'partner' && debt.user_id === profile?.id) return false;
            }

            // 3. Search Filter
            return (debt.person || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (debt.description || '').toLowerCase().includes(searchTerm.toLowerCase())
        })
        .sort((a, b) => {
            const getDueTime = (dateStr?: string | null) => {
                if (!dateStr) return 253402300800000
                const [y, m, d] = dateStr.split('-').map(Number)
                return new Date(y, m - 1, d).getTime()
            }
            const dueDateA = getDueTime(a.due_date)
            const dueDateB = getDueTime(b.due_date)

            if (sortBy === 'amount_desc') return (b.total_amount - b.paid_amount) - (a.total_amount - a.paid_amount)
            if (sortBy === 'amount_asc') return (a.total_amount - a.paid_amount) - (b.total_amount - b.paid_amount)
            if (sortBy === 'date_asc') return dueDateA - dueDateB
            if (sortBy === 'date_desc') return dueDateB - dueDateA
            return 0
        })

    const payables = processedDebts.filter(d => d.type === 'payable' && (d.status === 'active' || d.status === 'pending'))
    const receivables = processedDebts.filter(d => d.type === 'receivable' && (d.status === 'active' || d.status === 'pending'))



    const handleViewHistory = async (debt: Debt) => {
        if (!debt?.id) return
        setSelectedDebt(debt)
        setHistoryModalOpen(true)
        setLoadingHistory(true)
        try {
            const history = await debtService.getPaymentHistory(debt.id)
            setPaymentHistory(history)
        } catch (error) {
            console.error('Error loading history:', error)
            toast.error('Error al cargar el historial')
        } finally {
            setLoadingHistory(false)
        }
    }

    const handlePayment = async (item: Debt, amount: number, accountId: string | null) => {
        if (item.user_id && profile?.id && item.user_id !== profile.id) {
            toast.error('Solo el titular de la deuda puede registrar abonos')
            return
        }
        try {
            await debtService.recordPayment(item.id, amount, accountId)
            toast.success('Pago registrado exitosamente')
            checkMission('PAY_DEBT') // Gamification Trigger
            void refetch()
            queryClient.invalidateQueries({ queryKey: ['debts'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
        } catch (error: any) {
            console.error(error)
            toast.error(error?.message || 'Error al registrar el pago')
        }
    }


    const handleDelete = async (debt: Debt) => {
        if (debt.user_id && profile?.id && debt.user_id !== profile.id) {
            toast.error('Solo el titular puede eliminar este registro')
            return
        }

        const dateToEvaluate = debt.created_at || debt.start_date
        const debtAgeInDays = dateToEvaluate
            ? Math.floor((Date.now() - new Date(dateToEvaluate).getTime()) / (1000 * 60 * 60 * 24))
            : 0

        const isOlderThan45Days = debtAgeInDays >= 45

        if (isOlderThan45Days) {
            if (!confirm(`¿Estás seguro de eliminar este registro de "${debt.person}"?\n\nℹ️ Nota: Este registro tiene más de 45 días (${debtAgeInDays} días), por lo que su movimiento contable es histórico e inmutable (no se alterarán saldos pasados).`)) {
                return
            }
            try {
                await debtService.deleteDebt(debt.id, false)
                toast.success('Deuda eliminada del panel (historial contable protegido)')
                void refetch()
                queryClient.invalidateQueries({ queryKey: ['debts'] })
                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            } catch (error: any) {
                console.error(error)
                toast.error(error?.message || 'Error al eliminar el registro')
            }
        } else {
            if (confirm(`¿Estás seguro de eliminar el registro de "${debt.person}"?`)) {
                const withTransactions = confirm('¿Deseas también REVERTIR la transacción original de tu cuenta? (Esto devolverá el dinero descontado/sumado a tu saldo actual)');
                try {
                    await debtService.deleteDebt(debt.id, withTransactions)
                    toast.success(withTransactions ? 'Deuda eliminada y dinero restaurado' : 'Deuda eliminada (sin alterar saldos)')
                    void refetch()
                    queryClient.invalidateQueries({ queryKey: ['debts'] })
                    queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                    queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                    queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                } catch (error: any) {
                    console.error(error)
                    toast.error(error?.message || 'Error al eliminar el registro')
                }
            }
        }
    }

    const handleEdit = (debt: Debt) => {
        if (debt.user_id && profile?.id && debt.user_id !== profile.id) {
            toast.error('Solo el titular puede editar este registro')
            return
        }
        setEditingDebt(debt)
        setIsModalOpen(true)
    }


    const debtHelpBullets = [
        'Deudas (Debo): Registra lo que debes pagar y vincula el pago a una de tus cuentas reales.',
        'Préstamos (Me deben): Controla a quién le prestaste dinero y cuánto falta por cobrar.',
        'Historial de Pagos: Visualiza una línea de tiempo con cada abono realizado hasta saldar la cuenta.',
        'Google Calendar: Agéndate recordatorios de vencimiento individuales con 1 clic en cada deuda.',
    ]

    const infoBadgeDebts = (
        <InfoBadge
            title="Gestión de Deudas y Préstamos"
            description="Mantén un registro impecable de tus compromisos financieros y cobros pendientes."
            bulletPoints={debtHelpBullets}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 pb-24">
            <Modal
                isOpen={showDebtsMobileMenu}
                onClose={() => setShowDebtsMobileMenu(false)}
                title="Más opciones"
            >
                <div className="space-y-3 pt-2">
                    <Button
                        variant="outline"
                        onClick={() => {
                            handleExportPDF()
                            setShowDebtsMobileMenu(false)
                        }}
                        className="w-full justify-start gap-3 h-12 rounded-xl border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-300"
                    >
                        <FileText size={20} />
                        Reporte PDF
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => {
                            void handleExportExcel()
                            setShowDebtsMobileMenu(false)
                        }}
                        className="w-full justify-start gap-3 h-12 rounded-xl border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                    >
                        <Download size={20} />
                        Excel
                    </Button>
                </div>
            </Modal>

            {isNext ? (
                <ScreenHeader
                    title="Deudas y Préstamos"
                    subtitle="Controla lo que debes y lo que te deben."
                    showBack
                    icon={<CalendarClock size={22} strokeWidth={2.25} />}
                    actions={infoBadgeDebts}
                />
            ) : (
                <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2 flex-nowrap sm:flex-wrap">
                            <div className={cn(
                                "p-1.5 rounded-xl",
                                mode === 'joint' ? "bg-indigo-50 dark:bg-indigo-900/20" : "bg-blue-50 dark:bg-blue-900/20"
                            )}>
                                <CalendarClock className={mode === 'joint' ? "text-indigo-600" : "text-blue-600"} size={22} />
                            </div>
                            Deudas y Préstamos
                            {infoBadgeDebts}
                        </h1>
                        <p className="text-gray-400 dark:text-gray-500 text-sm mt-0.5">
                            Controla lo que debes y lo que te deben. 💸
                        </p>
                    </div>
                </div>
            )}

            {/* --- SMART CONTROL BAR (Unified Toolbar) --- */}
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl p-3 rounded-2xl border border-gray-100 dark:border-white/5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                    {/* Left: Toggles if needed - Removed redundant toggle to follow global mode */}

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <Button
                            onClick={() => setIsModalOpen(true)}
                            className={cn(
                                "flex-1 sm:flex-none text-white shadow-lg rounded-xl py-5 sm:py-2 text-sm font-black uppercase tracking-widest transition-all",
                                mode === 'joint' 
                                    ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20" 
                                    : "bg-blue-600 hover:bg-blue-700 shadow-blue-500/20"
                            )}
                        >
                            <Plus size={18} className="mr-2" />
                            Nuevo
                        </Button>
                        <div className="md:hidden shrink-0">
                            <Button
                                variant="ghost"
                                onClick={() => setShowDebtsMobileMenu(true)}
                                className="h-full px-3 bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 rounded-xl border border-gray-200 dark:border-slate-700"
                                aria-label="Más opciones"
                            >
                                <MoreHorizontal size={20} />
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="hidden md:flex items-center gap-2 border-t border-gray-100 dark:border-white/5 pt-3 mt-1">
                    <Button
                        variant="ghost"
                        onClick={handleExportPDF}
                        className="flex-1 h-9 px-3 gap-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-[10px] font-bold uppercase tracking-wider"
                    >
                        <FileText size={16} />
                        PDF
                    </Button>
                    <Button
                        variant="ghost"
                        onClick={handleExportExcel}
                        className="flex-1 h-9 px-3 gap-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg text-[10px] font-bold uppercase tracking-wider"
                    >
                        <Download size={16} />
                        Excel
                    </Button>
                </div>
            </div>

            {/* Search & Sort Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                        type="text"
                        className={cn(
                            "block w-full pl-9 pr-3 py-2 border border-gray-100 dark:border-white/5 rounded-xl text-sm bg-white/50 dark:bg-slate-900/50 text-gray-900 dark:text-white placeholder-gray-500 transition-all shadow-sm outline-none",
                            mode === 'joint' ? "focus:ring-2 focus:ring-indigo-500" : "focus:ring-2 focus:ring-blue-500"
                        )}
                        placeholder="Buscar por persona o concepto..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Sort Dropdown / Toggles */}
                <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-hide">
                    <button
                        onClick={() => setSortBy(sortBy.includes('amount') ? (sortBy === 'amount_desc' ? 'amount_asc' : 'amount_desc') : 'amount_desc')}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-black uppercase tracking-wider whitespace-nowrap transition-colors ${sortBy.includes('amount')
                            ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-400'
                            : 'bg-white border-gray-100 text-gray-500 dark:bg-slate-800 dark:border-white/5 dark:text-gray-400'
                            }`}
                    >
                        {sortBy === 'amount_desc' ? <SortDesc size={14} /> : <SortAsc size={14} />}
                        Monto
                    </button>
                    <button
                        onClick={() => setSortBy(sortBy.includes('date') ? (sortBy === 'date_desc' ? 'date_asc' : 'date_desc') : 'date_desc')}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-black uppercase tracking-wider whitespace-nowrap transition-colors ${sortBy.includes('date')
                            ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-400'
                            : 'bg-white border-gray-100 text-gray-500 dark:bg-slate-800 dark:border-white/5 dark:text-gray-400'
                            }`}
                    >
                        {sortBy === 'date_asc' ? <SortAsc size={14} /> : <SortDesc size={14} />}
                        Vencimiento
                    </button>

                    {/* Identity Filters (Joint Mode Only) */}
                    {mode === 'joint' && (
                        <div className="flex bg-gray-100/50 dark:bg-slate-800/50 p-1 rounded-xl border border-gray-100 dark:border-white/5 gap-1">
                            <button
                                onClick={() => setIdentityFilter('all')}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    identityFilter === 'all'
                                        ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-md ring-2 ring-slate-900/10 dark:ring-white/20"
                                        : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-200"
                                )}
                            >
                                TODOS
                            </button>
                            <button
                                onClick={() => setIdentityFilter('mine')}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    identityFilter === 'mine'
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                                        : "text-blue-500 dark:text-blue-400 hover:bg-blue-50/50"
                                )}
                            >
                                {myName}
                            </button>
                            <button
                                onClick={() => setIdentityFilter('partner')}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    identityFilter === 'partner'
                                        ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                                        : "text-purple-600 dark:text-purple-400 hover:bg-purple-50/50"
                                )}
                            >
                                {partnerName}
                            </button>
                        </div>
                    )}
                </div>
            </div>



            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Payables Column */}
                <div id="payables" className="space-y-4">
                    <div className="bg-red-50 dark:bg-red-900/10 p-4 rounded-2xl border border-red-100 dark:border-red-900/30 flex items-center justify-between">
                        <h2 className="font-bold text-red-700 dark:text-red-400 flex items-center gap-2 text-sm sm:text-base">
                            <ArrowDownRight size={20} /> Deudas y Compromisos
                        </h2>
                        <span className="text-xs font-bold px-3 py-1 bg-red-100/80 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-full border border-red-200/60 dark:border-red-800/40">
                            {payables.length === 1 ? '1 pendiente' : `${payables.length} pendientes`}
                        </span>
                    </div>
                    {payables.length === 0 ? (
                        searchTerm ? (
                            <p className="text-center text-gray-400 py-8">No se encontraron deudas con ese criterio.</p>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-red-100 dark:border-red-900/35 bg-red-50/40 dark:bg-red-950/20 px-4 py-10 text-center space-y-4">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400">
                                    <ArrowDownRight size={24} aria-hidden />
                                </div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">No tienes deudas activas registradas.</p>
                                <Button
                                    type="button"
                                    onClick={() => setIsModalOpen(true)}
                                    className={
                                        isNext
                                            ? 'rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold px-5 py-2.5'
                                             : 'rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5'
                                    }
                                >
                                    <Plus size={16} className="inline mr-1.5 -mt-0.5" />
                                    Registrar deuda
                                </Button>
                            </div>
                        )
                    ) : (
                        payables.map(item => (
                            <DebtItem
                                key={item.id}
                                item={item}
                                ownerName={mode === 'joint' ? profiles?.find(p => p.id === item.user_id)?.full_name?.split(' ')[0] : undefined}
                                onDelete={handleDelete}
                                onPayment={(debt) => {
                                    setDebtForPayment(debt)
                                    setIsPaymentModalOpen(true)
                                }}
                                onViewHistory={handleViewHistory}
                                onEdit={handleEdit}
                                onCalendarSync={handleGoogleCalendarSync}
                                currentUserId={profile?.id}
                            />

                        ))
                    )}
                </div>

                {/* Receivables Column */}
                <div id="receivables" className="space-y-4">
                    <div className="bg-emerald-50 dark:bg-emerald-900/10 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/30 flex items-center justify-between">
                        <h2 className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2 text-sm sm:text-base">
                            <ArrowUpRight size={20} /> Préstamos a Cobrar
                        </h2>
                        <span className="text-xs font-bold px-3 py-1 bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-full border border-emerald-200/60 dark:border-emerald-800/40">
                            {receivables.length === 1 ? '1 por cobrar' : `${receivables.length} por cobrar`}
                        </span>
                    </div>
                    {receivables.length === 0 ? (
                        searchTerm ? (
                            <p className="text-center text-gray-400 py-8">No se encontraron cobros con ese criterio.</p>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-emerald-100 dark:border-emerald-900/35 bg-emerald-50/40 dark:bg-emerald-950/20 px-4 py-10 text-center space-y-4">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                                    <ArrowUpRight size={24} aria-hidden />
                                </div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">No tienes préstamos por cobrar registrados.</p>
                                <Button
                                    type="button"
                                    onClick={() => setIsModalOpen(true)}
                                    className={
                                        isNext
                                            ? 'rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold px-5 py-2.5'
                                            : 'rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-5 py-2.5'
                                    }
                                >
                                    <Plus size={16} className="inline mr-1.5 -mt-0.5" />
                                    Registrar préstamo
                                </Button>
                            </div>
                        )
                    ) : (
                        receivables.map(item => (
                            <DebtItem
                                key={item.id}
                                item={item}
                                ownerName={mode === 'joint' ? profiles?.find(p => p.id === item.user_id)?.full_name?.split(' ')[0] : undefined}
                                onDelete={handleDelete}
                                onPayment={(debt) => {
                                    setDebtForPayment(debt)
                                    setIsPaymentModalOpen(true)
                                }}
                                onViewHistory={handleViewHistory}
                                onEdit={handleEdit}
                                onCalendarSync={handleGoogleCalendarSync}
                                currentUserId={profile?.id}
                            />
                        ))
                    )}
                </div>
            </div>

            <SmartDebtForm
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false)
                    setEditingDebt(null)
                }}
                onSuccess={handleCreateSuccess}
                initialData={editingDebt as Debt}
            />

            <DebtPaymentModal
                isOpen={isPaymentModalOpen}
                debt={debtForPayment as Debt}
                onClose={() => setIsPaymentModalOpen(false)}
                onConfirm={handlePayment}
            />


            <Modal
                isOpen={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                title={selectedDebt ? `Historial: ${selectedDebt.person}` : 'Historial de Pagos'}
            >
                {selectedDebt && (
                    <div className="max-h-[70vh] overflow-y-auto pr-2">
                        {loadingHistory ? (
                            <div className="flex justify-center py-8">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                            </div>
                        ) : (
                            <PaymentTimeline debt={selectedDebt as Debt} payments={paymentHistory} />
                        )}
                    </div>
                )}
            </Modal>

            {debtForPurpose && (
                <DebtPurposeModal
                    isOpen={isPurposeModalOpen}
                    debt={debtForPurpose as Debt}
                    onSelect={handleSelectPurpose}
                    onClose={() => setIsPurposeModalOpen(false)}
                />
            )}

            <Modal
                isOpen={isTransactionModalOpen}
                closeOnBackdropClick={false}
                onClose={() => setIsTransactionModalOpen(false)}
                title="Completar Transacción Real"
                maxWidth="4xl"
            >
                <TransactionForm
                    onSuccess={() => {
                        setIsTransactionModalOpen(false)
                        toast.success('¡Gasto registrado exitosamente!')
                    }}
                    onCancel={() => setIsTransactionModalOpen(false)}
                    initialData={prepopulatedTx}
                />
            </Modal>
        </div>
    )
}
