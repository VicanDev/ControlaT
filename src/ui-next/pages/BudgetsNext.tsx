import { useState, useMemo, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, PiggyBank, Search, LayoutGrid, LayoutList, User, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'
import { BudgetCard } from '@/components/budgets/BudgetCard'
import { BudgetListItem } from '@/components/budgets/BudgetListItem'
import { BudgetForm } from '@/components/budgets/BudgetForm'
import { PremiumModal } from '@/components/PremiumModal'
import { budgetService } from '@/services/budgets'
import { useAuth } from '@/context/AuthContext'
import { useBudgets } from '@/hooks/useBudgets'
import { useTransactionsRealtime } from '@/hooks/useTransactionsRealtime'
import { useAccountProfiles } from '@/hooks/useJointAccount'
import type { Budget } from '@/types'
import toast from 'react-hot-toast'
import { useProfile } from '@/context/ProfileContext'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { BudgetDetailsModal } from '@/components/budgets/BudgetDetailsModal'
import { roundToCent } from '@/utils/math'
import { isIOS } from '@/utils/device'
import { useWorld } from '@/context/WorldContext'
import { ScreenHeader } from '../components/ScreenHeader'
import { FREE_TIER_LIMITS } from '@/utils/tierConfig'

export default function BudgetsNext() {
    const { user } = useAuth()
    const { loading: profileLoading, isPremium, profile } = useProfile()
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    
    const queryClient = useQueryClient()
    const [currentDate, setCurrentDate] = useState(new Date())

    const { budgets, isLoading: loading } = useBudgets(currentDate, mode)
    const { data: profiles } = useAccountProfiles(profile?.id)

    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['budgets'] })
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

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['budgets'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient])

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
    const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('list')

    const [searchTerm, setSearchTerm] = useState('')
    const [sortBy, setSortBy] = useState<'amount_desc' | 'amount_asc' | 'risk' | 'safe'>('risk')
    const [identityFilter, setIdentityFilter] = useState<'all' | 'joint' | string>('all')
    const [showPremiumModal, setShowPremiumModal] = useState(false)


    const handleSave = async (data: { categoryId: string; amount: number; currency: any; world?: 'personal' | 'joint' }) => {
        if (!user) return

        try {
            await budgetService.upsertBudget({
                id: editingBudget?.id,
                category_id: data.categoryId,
                amount: roundToCent(data.amount),
                currency: data.currency,
                month: editingBudget ? editingBudget.month : currentDate,
                user_id: editingBudget ? editingBudget.user_id : user.id,
                world: data.world ?? mode  // Respetar la elección del formulario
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

    const processedBudgets = useMemo(() => {
        return budgets
            .filter(b => {
                if (!b.category?.name.toLowerCase().includes(searchTerm.toLowerCase())) return false
                if (identityFilter === 'all') return true // Visibilidad Total Incondicional
                if (identityFilter === 'joint') return b.world === 'joint'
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
    }, [budgets, searchTerm, sortBy, identityFilter, mode, user?.id])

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

    return (
        <div className="space-y-6 pb-24 max-w-5xl mx-auto custom-scrollbar">
            {/* Cabecera Premium UI-Next */}
            <ScreenHeader
                title={isJointWorld ? "Nuestros Presupuestos" : "Presupuestos"}
                subtitle={isJointWorld ? "Límites compartidos para el equipo" : "Controla tus límites de gasto del mes"}
                showBack
                icon={<PiggyBank size={24} className={isJointWorld ? "text-indigo-500" : "text-primary-500"} />}
            />

            <div className="flex flex-col gap-5 pt-2">

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/60 dark:bg-slate-900/40 p-3 rounded-2xl border border-gray-100 dark:border-white/5 backdrop-blur-xl shadow-sm">
                    {/* Month Picker */}
                    <div className="relative group px-3 bg-gray-100/50 dark:bg-slate-800/50 rounded-xl py-2 flex-grow sm:flex-grow-0 min-w-[150px] text-center">
                        <div className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-widest text-center">
                            {format(currentDate, 'MMMM yyyy', { locale: es })}
                        </div>
                        <input
                            type="month"
                            value={format(currentDate, 'yyyy-MM')}
                            onChange={(e) => setCurrentDate(new Date(e.target.value + '-01'))}
                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                    </div>

                    {/* Button Create */}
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
                        className={cn(
                            "w-full sm:w-auto h-11 px-6 rounded-xl text-sm font-bold shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2",
                            (isPremium || budgets.length < FREE_TIER_LIMITS.BUDGETS_COUNT)
                                ? (mode === 'joint' 
                                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20' 
                                    : 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-500/20')
                                : 'bg-gray-100 dark:bg-slate-800 text-gray-500 border border-dashed border-gray-300 dark:border-slate-600'
                        )}
                    >
                        <Plus size={18} />
                        <span>Crear Presupuesto</span>
                        {!isPremium && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white/20 dark:bg-white/10 text-white dark:text-slate-200">
                                {budgets.length}/{FREE_TIER_LIMITS.BUDGETS_COUNT}
                            </span>
                        )}
                    </Button>
                </div>
                
                {/* Identity Filter Chips (Visibles solo en modo mancomunado / pareja) */}
                {isJointWorld && (
                    <div className="w-full flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 border-b border-gray-100 dark:border-slate-800">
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
                            Todo
                        </button>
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
                            Compartido
                        </button>
                    </div>
                )}

                {/* Search & Sort Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="relative w-full sm:w-1/2 group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-500 transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder="Buscar presupuesto..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 focus:ring-2 focus:ring-primary-500/20 text-sm font-medium transition-all shadow-sm"
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar">
                        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-slate-800 flex-shrink-0">
                            <button
                                onClick={() => setSortBy('risk')}
                                className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all ${sortBy === 'risk' ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                Riesgo
                            </button>
                            <button
                                onClick={() => setSortBy('amount_desc')}
                                className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all ${sortBy === 'amount_desc' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                Mayor
                            </button>
                        </div>
                        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-slate-800 flex-shrink-0">
                            <button
                                onClick={() => setLayoutMode('grid')}
                                className={`p-1.5 rounded-lg transition-all ${layoutMode === 'grid' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                <LayoutGrid size={16} />
                            </button>
                            <button
                                onClick={() => setLayoutMode('list')}
                                className={`p-1.5 rounded-lg transition-all ${layoutMode === 'list' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                <LayoutList size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {
                loading ? (
                    <div className="text-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                    </div>
                ) : processedBudgets.length === 0 ? (
                    <div className="text-center py-16 bg-white/30 dark:bg-slate-900/30 rounded-3xl border border-dashed border-gray-200 dark:border-slate-800 backdrop-blur-sm">
                        <div className="mx-auto w-12 h-12 bg-primary-50 dark:bg-primary-900/20 rounded-2xl flex items-center justify-center text-primary-600 dark:text-primary-400 mb-4">
                            <PiggyBank size={24} />
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                            {searchTerm ? 'No hay presupuestos que coincidan' : `Sin presupuestos para ${format(currentDate, 'MMMM', { locale: es })}`}
                        </h3>
                        <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto text-sm mt-1">
                            {searchTerm ? 'Intenta usar otro término de búsqueda.' : 'Establece límites para mantener tus gastos familiares o personales al margen.'}
                        </p>
                    </div>
                ) : (
                    <div>
                        {layoutMode === 'grid' ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                keyboardAware={true}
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
