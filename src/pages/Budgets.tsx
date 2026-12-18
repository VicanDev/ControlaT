import { useState, useMemo, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, PiggyBank, ChevronLeft, ChevronRight, Search, LayoutGrid, LayoutList, Download, FileText, Lock } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { BudgetCard } from '../components/budgets/BudgetCard'
import { BudgetListItem } from '../components/budgets/BudgetListItem'
import { BudgetForm } from '../components/budgets/BudgetForm'
import { PremiumModal } from '../components/PremiumModal'
import { budgetService } from '../services/budgets'
import { useAuth } from '../context/AuthContext'
import { useCurrency } from '../context/CurrencyContext'
import { useBudgets } from '../hooks/useBudgets'
import { useTransactionsRealtime } from '../hooks/useTransactionsRealtime'
import { useAccountProfiles } from '../hooks/useJointAccount'
import type { Budget } from '../types'
import toast from 'react-hot-toast'
import { useProfile } from '../context/ProfileContext'
import { addMonths, subMonths, format } from 'date-fns'
import { es } from 'date-fns/locale'
import { generateBudgetReport } from '../utils/budgetPdfGenerator'
import { exportBudgetsToExcel } from '../utils/budgetExportUtils'
import { BudgetDetailsModal } from '../components/budgets/BudgetDetailsModal'
import { InfoBadge } from '../components/ui/InfoBadge'
import { HelpCircle } from 'lucide-react'
import { roundToCent } from '../utils/math'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '@/context/WorldContext'
import { cn } from '../lib/utils'
import { User, Users } from 'lucide-react'
import { FREE_TIER_LIMITS } from '../utils/tierConfig'

type BudgetsVariant = 'default' | 'next'

export default function Budgets({ variant = 'default' }: { variant?: BudgetsVariant }) {
    const isNext = variant === 'next'
    const { user } = useAuth()
    const { loading: profileLoading, isPremium, profile } = useProfile()
    const { symbol } = useCurrency()
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const queryClient = useQueryClient()
    const [currentDate, setCurrentDate] = useState(new Date())

    const { budgets, isLoading: loading } = useBudgets(currentDate, mode)
    const { data: profiles } = useAccountProfiles(profile?.id)

    // Carga diferida: presupuestos + transacciones del mes (spent recalculado)
    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['budgets', format(currentDate, 'yyyy-MM'), mode] })
            queryClient.invalidateQueries({ queryKey: ['transactions', mode] })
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
    }, [queryClient, mode, currentDate])

    // iOS PWA: al volver a visible, refrescar límites y movimientos del mes
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['budgets', format(currentDate, 'yyyy-MM'), mode] })
            queryClient.invalidateQueries({ queryKey: ['transactions', mode] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient, mode, currentDate])

    // Realtime: al cambiar transacciones, useTransactionsByMonth se invalida y budgets se recalcula
    useTransactionsRealtime(user?.id)

    // Auto-Saneamiento Silencioso: Una única vez por usuario para reparar presupuestos que quedaron corruptos como 'joint'
    useEffect(() => {
        if (!profile?.id) return
        const migrationKey = `controlat_budgets_world_fix_v1_${profile.id}`
        if (localStorage.getItem(migrationKey)) return

        budgetService.resetMyBudgetsToPersonal(profile.id)
            .then(() => {
                localStorage.setItem(migrationKey, 'true')
                queryClient.invalidateQueries({ queryKey: ['budgets'] })
            })
            .catch((err) => console.error('Error auto-migrating budgets to personal:', err))
    }, [profile?.id, queryClient])

    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingBudget, setEditingBudget] = useState<Budget | null>(null)
    const [detailsModalOpen, setDetailsModalOpen] = useState(false)

    const [selectedBudget, setSelectedBudget] = useState<Budget | null>(null)
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
    const [searchTerm, setSearchTerm] = useState('')
    const [sortBy, setSortBy] = useState<'amount_desc' | 'amount_asc' | 'risk' | 'safe'>('risk')
    const [identityFilter, setIdentityFilter] = useState<'all' | 'joint' | string>('all')
    const [showPremiumModal, setShowPremiumModal] = useState(false)


    const handleSave = async (data: { categoryId: string; amount: number; currency: any, world?: 'personal' | 'joint' }) => {
        if (!user) return

        try {
            await budgetService.upsertBudget({
                id: editingBudget?.id,
                category_id: data.categoryId,
                amount: roundToCent(data.amount),
                currency: data.currency,
                month: editingBudget ? editingBudget.month : currentDate,
                user_id: editingBudget ? editingBudget.user_id : user.id,
                world: data.world ?? (mode === 'joint' ? 'joint' : 'personal')
            })

            toast.success(editingBudget ? 'Presupuesto actualizado' : 'Presupuesto guardado')
            setIsModalOpen(false)
            setEditingBudget(null)
            await queryClient.invalidateQueries({ queryKey: ['budgets'] })
        } catch (error) {
            console.error(error)
            toast.error('Error al guardar presupuesto')
        }
    }

    const handleExportPDF = () => {
        if (!isPremium) {
            toast.error('Esta función es para usuarios Premium 🌟')
            return
        }
        try {
            generateBudgetReport(budgets, currentDate, symbol)
            toast.success('Reporte generado 📄')
        } catch (error) {
            console.error(error)
            toast.error('Error al generar PDF')
        }
    }

    const handleExportExcel = async () => {
        if (!isPremium) {
            toast.error('Esta función es para usuarios Premium 🌟')
            return
        }
        try {
            const userName = profile?.full_name || 'Usuario'
            await exportBudgetsToExcel(budgets, currentDate, userName)
            toast.success('Reporte Excel generado 📊')
        } catch (e) {
            console.error(e)
            toast.error('Error al exportar')
        }
    }

    // Filter & Sort Logic (roundToCent para comparaciones exactas)
    const processedBudgets = useMemo(() => {
        return budgets
            .filter(b => (b.category?.name || '').toLowerCase().includes(searchTerm.toLowerCase()))
            .filter(b => {
                if (identityFilter === 'all') return true
                if (identityFilter === 'joint') return b.world === 'joint'
                // Si es un ID de usuario específico (Filtro por miembro)
                return b.world === 'personal' && b.user_id === identityFilter
            })
            .sort((a, b) => {
                const amtA = roundToCent(a.amount)
                const amtB = roundToCent(b.amount)
                const spentA = roundToCent(a.spent || 0)
                const spentB = roundToCent(b.spent || 0)
                const pA = amtA > 0 ? spentA / amtA : 0
                const pB = amtB > 0 ? spentB / amtB : 0

                if (sortBy === 'amount_desc') return amtB - amtA
                if (sortBy === 'amount_asc') return amtA - amtB
                if (sortBy === 'risk') {
                    if (pA > 1 && pB <= 1) return -1
                    if (pB > 1 && pA <= 1) return 1
                    return pB - pA
                }
                return 0
            })
    }, [budgets, searchTerm, sortBy, identityFilter])

    const handleDelete = async (budget: Budget) => {
        try {
            await budgetService.deleteBudget(budget.id)
            toast.success('Presupuesto eliminado')
            await queryClient.invalidateQueries({ queryKey: ['budgets'] })
        } catch (error) {
            console.error(error)
            toast.error('Error al eliminar presupuesto')
        }
    }

    const budgetsInfoBadge = (
        <InfoBadge
            title={isJointWorld ? 'Presupuestos (COMPARTIDO)' : 'Control de Presupuestos'}
            description={
                isJointWorld
                    ? 'Límites de gasto del hogar/equipo por categoría para el mes (mundo COMPARTIDO).'
                    : 'Establece límites de gasto por categoría para mantener tus finanzas bajo control cada mes.'
            }
            bulletPoints={[
                "Límites por Categoría: Define cuánto quieres gastar como máximo en comida, transporte, etc.",
                "Indicador de Riesgo: Los colores te avisan si estás cerca (amarillo) o has superado (rojo) tu límite.",
                "Sincronización Automática: Se actualiza en tiempo real con cada gasto que registras.",
                "Historial Mensual: Navega entre meses para comparar tu disciplina financiera en el tiempo."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    const monthPickerAndNew = (
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-white/5 self-end md:self-auto">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentDate(prev => subMonths(prev, 1))}
                    className="h-8 w-8 p-0 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-500"
                >
                    <ChevronLeft size={18} />
                </Button>

                <div className="relative group px-2">
                    <div className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-widest text-center min-w-[100px]">
                        {format(currentDate, 'MMMM yyyy', { locale: es })}
                    </div>
                    <input
                        type="month"
                        value={format(currentDate, 'yyyy-MM')}
                        onChange={(e) => setCurrentDate(new Date(e.target.value + '-01'))}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                </div>

                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentDate(prev => addMonths(prev, 1))}
                    className="h-8 w-8 p-0 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-500"
                >
                    <ChevronRight size={18} />
                </Button>
            </div>

            <Button
                disabled={loading || profileLoading}
                onClick={() => {
                    if (profileLoading) return
                    if (!isPremium && budgets.length >= FREE_TIER_LIMITS.BUDGETS_COUNT) {
                        setShowPremiumModal(true)
                        return
                    }
                    setEditingBudget(null)
                    setIsModalOpen(true)
                }}
                className={
                    (isPremium || budgets.length < FREE_TIER_LIMITS.BUDGETS_COUNT)
                        ? isNext
                            ? 'h-10 px-4 bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-500/20 flex items-center gap-1.5'
                            : 'h-10 px-4 flex items-center gap-1.5'
                        : isNext
                            ? 'h-10 px-4 bg-gray-100 dark:bg-slate-800 text-gray-400 border border-dashed border-gray-300 dark:border-slate-600 hover:border-primary-400 hover:text-primary-600 flex items-center gap-1.5'
                            : 'h-10 px-4 bg-gray-100 dark:bg-slate-800 text-gray-400 border border-dashed border-gray-300 dark:border-slate-600 hover:border-blue-400 hover:text-blue-500 flex items-center gap-1.5'
                }
            >
                {(isPremium || budgets.length < FREE_TIER_LIMITS.BUDGETS_COUNT) ? (
                    <Plus className="h-4 w-4" />
                ) : (
                    <Lock className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Nuevo</span>
                {!isPremium && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white/20 dark:bg-white/10 text-white dark:text-slate-200">
                        {budgets.length}/{FREE_TIER_LIMITS.BUDGETS_COUNT}
                    </span>
                )}
            </Button>
        </div>
    )

    return (
        <div className="space-y-6 pb-24">
            <div className="flex flex-col gap-4">
                {isNext ? (
                    <>
                        <ScreenHeader
                            title="Presupuestos mensuales"
                            subtitle="Define límites inteligentes para tus gastos."
                            showBack
                            icon={<PiggyBank size={20} strokeWidth={2.25} />}
                            actions={budgetsInfoBadge}
                        />
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            {monthPickerAndNew}
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-3">
                                <div className="p-2 bg-blue-600 rounded-xl text-white shadow-lg shadow-blue-600/20">
                                    <PiggyBank size={20} />
                                </div>
                                Presupuestos Mensuales
                                {budgetsInfoBadge}
                            </h1>
                            <p className="text-gray-400 dark:text-gray-500 text-sm mt-0.5 ml-12">
                                Define límites inteligentes para tus gastos. 🎯
                            </p>
                        </div>
                        {monthPickerAndNew}
                    </div>
                )}

                {/* Smart Control Bar (Glassmorphism) */}
                <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl p-3 rounded-2xl border border-gray-100 dark:border-white/5 shadow-sm space-y-4">
                    {/* Identity Filter Chips (Visibles solo en modo mancomunado / pareja) */}
                    {isJointWorld && (
                        <div className="w-full min-h-[40px] flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-1 border-b border-gray-100 dark:border-white/5 relative z-20">
                            <button
                                onClick={() => setIdentityFilter('all')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border whitespace-nowrap flex-shrink-0",
                                    identityFilter === 'all'
                                        ? "bg-gradient-to-r from-purple-600 to-blue-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/30 ring-2 ring-indigo-400/40 font-black"
                                        : "bg-white dark:bg-slate-800 text-gray-400 border-gray-100 dark:border-white/5 hover:text-gray-600"
                                )}
                            >
                                <LayoutGrid size={12} />
                                TODAS
                            </button>

                            {/* Filtro por Miembros Reales */}
                            {profiles?.map(p => {
                                const isMe = p.id === user?.id
                                return (
                                    <button
                                        key={p.id}
                                        onClick={() => setIdentityFilter(p.id)}
                                        className={cn(
                                            "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border whitespace-nowrap flex-shrink-0",
                                            identityFilter === p.id
                                                ? isMe 
                                                    ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20"
                                                    : "bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-500/20"
                                                : isMe
                                                    ? "bg-white dark:bg-slate-800 text-blue-500 border-blue-50 dark:border-blue-900/20 hover:border-blue-200"
                                                    : "bg-white dark:bg-slate-800 text-purple-600 border-purple-50 dark:border-purple-900/20 hover:border-purple-200"
                                        )}
                                    >
                                        <User size={12} />
                                        {p.full_name?.split(' ')[0] || (isMe ? 'Tú' : 'Pareja')}
                                    </button>
                                )
                            })}

                            <button
                                onClick={() => setIdentityFilter('joint')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border whitespace-nowrap flex-shrink-0",
                                    identityFilter === 'joint'
                                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20"
                                        : "bg-white dark:bg-slate-800 text-indigo-600 border-indigo-50 dark:border-indigo-900/20 hover:text-indigo-600"
                                )}
                            >
                                <Users size={12} />
                                COMPARTIDO
                            </button>
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                        {/* Search */}
                        <div className="relative w-full sm:flex-1 group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
                            <input
                                type="text"
                                placeholder="Buscar categoría..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 rounded-xl bg-gray-100/50 dark:bg-slate-800/50 border-none focus:ring-2 focus:ring-blue-500/20 text-sm font-medium transition-all"
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar">
                            {/* Sort Toggles */}
                            <div className="flex bg-gray-100/50 dark:bg-slate-800/50 p-1 rounded-xl flex-shrink-0">
                                <button
                                    onClick={() => setSortBy('risk')}
                                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all ${sortBy === 'risk' ? 'bg-white dark:bg-slate-700 shadow-sm text-rose-600 dark:text-rose-400' : 'text-gray-400 hover:text-gray-600'}`}
                                >
                                    RIESGO
                                </button>
                                <button
                                    onClick={() => setSortBy('amount_desc')}
                                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all ${sortBy === 'amount_desc' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-400 hover:text-gray-600'}`}
                                >
                                    MAYOR $$
                                </button>
                            </div>

                            {/* View Toggles */}
                            <div className="flex bg-gray-100/50 dark:bg-slate-800/50 p-1 rounded-xl flex-shrink-0">
                                <button
                                    onClick={() => setViewMode('grid')}
                                    className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-400 hover:text-gray-600'}`}
                                >
                                    <LayoutGrid size={16} />
                                </button>
                                <button
                                    onClick={() => setViewMode('list')}
                                    className={`p-1.5 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-400 hover:text-gray-600'}`}
                                >
                                    <LayoutList size={16} />
                                </button>
                            </div>

                            {/* Premium Actions */}
                            {isPremium && (
                                <div className="flex gap-1 ml-1 flex-shrink-0">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={handleExportPDF}
                                        className="h-9 w-9 rounded-xl hover:bg-rose-50 hover:text-rose-600 border border-transparent hover:border-rose-100 dark:hover:bg-rose-900/20"
                                        title="Exportar PDF"
                                    >
                                        <FileText size={16} />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={handleExportExcel}
                                        className="h-9 w-9 rounded-xl hover:bg-emerald-50 hover:text-emerald-600 border border-transparent hover:border-emerald-100 dark:hover:bg-emerald-900/20"
                                        title="Exportar Excel"
                                    >
                                        <Download size={16} />
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {
                loading ? (
                    <div className="text-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    </div>
                ) : processedBudgets.length === 0 ? (
                    <div className="text-center py-16 bg-white/30 dark:bg-slate-800/30 rounded-3xl border border-dashed border-zinc-200 dark:border-slate-700 backdrop-blur-sm">
                        <div className="mx-auto w-12 h-12 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 mb-4">
                            <PiggyBank size={24} />
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                            {searchTerm ? 'No se encontraron resultados' : `Sin presupuestos para ${format(currentDate, 'MMMM', { locale: es })}`}
                        </h3>
                        <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto">
                            {searchTerm ? 'Intenta con otro término.' : 'Crea tu primer presupuesto para controlar tus gastos.'}
                        </p>
                        {!searchTerm && (
                            <Button
                                onClick={() => {
                                    if (!isPremium && budgets.length >= FREE_TIER_LIMITS.BUDGETS_COUNT) { setShowPremiumModal(true); return }
                                    setIsModalOpen(true)
                                }}
                                className={(isPremium || budgets.length < FREE_TIER_LIMITS.BUDGETS_COUNT) ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20' : 'bg-gray-100 dark:bg-slate-800 text-gray-400 border border-dashed border-gray-300 dark:border-slate-600'}
                            >
                                {(isPremium || budgets.length < FREE_TIER_LIMITS.BUDGETS_COUNT) ? 'Crear Presupuesto' : <><Lock className="mr-1.5 h-4 w-4 inline" /> Crear Presupuesto</>}
                            </Button>
                        )}
                    </div>
                ) : (
                    <div>
                        {viewMode === 'grid' ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {processedBudgets.map(budget => (
                                    <BudgetCard
                                        key={budget.id}
                                        budget={budget}
                                        profiles={profiles}
                                        onClick={() => {
                                            setSelectedBudget(budget)
                                            setDetailsModalOpen(true)
                                        }}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {processedBudgets.map(budget => (
                                    <BudgetListItem
                                        key={budget.id}
                                        budget={budget}
                                        profiles={profiles}
                                        onClick={() => {
                                            setSelectedBudget(budget)
                                            setDetailsModalOpen(true)
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )
            }

            <Modal
                title={editingBudget ? "Editar Presupuesto" : "Nuevo Presupuesto"}
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false)
                    setEditingBudget(null)
                }}
            >
                <BudgetForm
                    initialData={editingBudget ? {
                        categoryId: editingBudget.category_id,
                        amount: editingBudget.amount,
                        currency: editingBudget.currency,
                        world: editingBudget.world
                    } : undefined}
                    onSubmit={handleSave}
                    onCancel={() => {
                        setIsModalOpen(false)
                        setEditingBudget(null)
                    }}
                />
            </Modal>

            {/* New Details Modal */}
            <BudgetDetailsModal
                isOpen={detailsModalOpen}
                onClose={() => setDetailsModalOpen(false)}
                budget={selectedBudget}
                currentDate={currentDate}
                onEdit={(budget) => {
                    setDetailsModalOpen(false)
                    setEditingBudget(budget)
                    setIsModalOpen(true)
                }}
                onDelete={handleDelete}
            />

            <PremiumModal
                isOpen={showPremiumModal}
                onClose={() => setShowPremiumModal(false)}
            />

        </div >
    )
}
