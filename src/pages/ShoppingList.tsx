// =====================================================
// ShoppingList - Listas de compras con React Query
// useShoppingLists, roundToCent, Calidad Total
// =====================================================

import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { Plus, Trash2, ArrowRight, ShoppingBag, CheckCircle2, TrendingUp, Calendar, Search, Download, ShoppingCart, Users, Lock, ShieldCheck, Pencil } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import type { ShoppingList } from '../types/shopping'
import { useCurrency } from '../context/CurrencyContext'
import toast from 'react-hot-toast'
import { ShoppingMode } from '../components/shopping/ShoppingMode'
import { useProfile } from '../context/ProfileContext'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { useUserCurrencies } from '../hooks/useUserCurrencies'
import type { CurrencyCode } from '../types'
import { generateShoppingExcel } from '../utils/shoppingExcelGenerator'
import { PremiumModal } from '../components/PremiumModal'
import { todayLocal, parseDateLocal } from '../utils/dateParser'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useShoppingLists } from '../hooks/useShoppingList'
import { roundToCent } from '../utils/math'
import { SkeletonShoppingLists } from '../components/ui/Skeleton'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useAuth } from '../context/AuthContext'
import { useAccountProfiles } from '../hooks/useJointAccount'
import { cn } from '@/lib/utils'
import { usePlatform } from '../context/PlatformContext'

import { useWorld } from '@/context/WorldContext'

type ShoppingListVariant = 'default' | 'next'

export default function ShoppingListPage({ variant = 'default' }: { variant?: ShoppingListVariant }) {
    const isNext = variant === 'next'
    const { format: formatMoney } = useCurrency()
    const { isPremium, profile } = useProfile()
    const { checkMission } = useGamification()
    const queryClient = useQueryClient()
    const { mode } = useWorld()
    const { hidePremiumLockUi } = usePlatform()

    const { lists, isLoading, refetch, createList, updateList, deleteList } = useShoppingLists(mode)
    const userCurrencies = useUserCurrencies()

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [editingList, setEditingList] = useState<ShoppingList | null>(null)
    const [newListName, setNewListName] = useState('')
    const [newListCurrency, setNewListCurrency] = useState<CurrencyCode>(useCurrency().currency)
    const [scheduledDate, setScheduledDate] = useState<string>(todayLocal())
    const [searchTerm, setSearchTerm] = useState('')
    const [showPremiumModal, setShowPremiumModal] = useState(false)
    const [selectedList, setSelectedList] = useState<ShoppingList | null>(null)
    const [newListWorld, setNewListWorld] = useState<'personal' | 'joint'>(mode)

    useEffect(() => {
        if (userCurrencies.length > 0 && !userCurrencies.some(c => c.value === newListCurrency)) {
            setNewListCurrency(userCurrencies[0].value)
        }
    }, [userCurrencies, newListCurrency])

    useEffect(() => {
        setNewListWorld(mode)
    }, [mode])

    useEffect(() => {
        // Evitar estados confusos al cambiar de mundo
        setSelectedList(null)
        setSearchTerm('')
        setIsCreateModalOpen(false)
        setEditingList(null)
        setIdentityFilter('all')
    }, [mode])

    const { user: authUser } = useAuth()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const [identityFilter, setIdentityFilter] = useState<'all' | 'mine' | 'partner' | 'joint'>('all')

    // Nombres dinámicos
    const myName = profile?.full_name?.split(' ')[0] || 'Mío'
    const partnerName = profiles?.find(p => p.id !== profile?.id)?.full_name?.split(' ')[0] || 'Pareja'

    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['shopping-lists', authUser.id, mode] })
                queryClient.invalidateQueries({ queryKey: ['shopping-items'] })
            }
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
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['shopping-lists', authUser.id, mode] })
            }
            queryClient.invalidateQueries({ queryKey: ['shopping-items'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient])

    const handleOpenCreateModal = () => {
        setEditingList(null)
        setNewListName('')
        setNewListCurrency(userCurrencies[0]?.value || useCurrency().currency)
        setScheduledDate(todayLocal())
        setNewListWorld(mode)
        setIsCreateModalOpen(true)
    }

    const handleOpenEditModal = (e: React.MouseEvent, list: ShoppingList) => {
        e.stopPropagation()
        if (!isPremium) {
            setShowPremiumModal(true)
            return
        }
        setEditingList(list)
        setNewListName(list.name)
        setNewListCurrency((list.currency as CurrencyCode) || 'PEN')
        setScheduledDate(list.scheduled_date || todayLocal())
        setNewListWorld(list.world)
        setIsCreateModalOpen(true)
    }

    const handleSaveList = async () => {
        if (!newListName.trim()) return
        try {
            if (editingList) {
                await updateList(editingList.id, {
                    name: newListName.trim(),
                    currency: newListCurrency,
                    scheduled_date: scheduledDate,
                    world: newListWorld,
                })
                setIsCreateModalOpen(false)
                setEditingList(null)
                toast.success('Lista actualizada')
                if (authUser?.id) {
                    queryClient.invalidateQueries({ queryKey: ['shopping-lists', authUser.id, mode] })
                }
                void refetch()
            } else {
                const newList = await createList({
                    name: newListName.trim(),
                    currency: newListCurrency,
                    scheduled_date: scheduledDate,
                    world: newListWorld,
                })
                setIsCreateModalOpen(false)
                setNewListName('')
                setScheduledDate(todayLocal())
                toast.success('Lista creada')
                checkMission('CREATE_SHOPPING_LIST')
                
                if (authUser?.id) {
                    queryClient.invalidateQueries({ queryKey: ['shopping-lists', authUser.id, mode] })
                }
                void refetch()
                setSelectedList(newList)
            }
        } catch {
            toast.error(editingList ? 'Error al actualizar lista' : 'Error al crear lista')
        }
    }

    const handleDeleteList = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation()
        if (!confirm('¿Eliminar esta lista?')) return
        try {
            await deleteList(id)
            toast.success('Lista eliminada')
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['shopping-lists', authUser.id, mode] })
            }
            void refetch()
        } catch {
            toast.error('Error al eliminar')
        }
    }

    if (selectedList) {
        return (
            <ShoppingMode
                list={selectedList}
                onBack={() => {
                    setSelectedList(null)
                    queryClient.invalidateQueries({ queryKey: ['shopping-lists'] })
                }}
                onSelectList={(newList) => {
                    setSelectedList(newList)
                    queryClient.invalidateQueries({ queryKey: ['shopping-lists'] })
                }}
            />
        )
    }

    const handleExportExcel = async () => {
        if (!isPremium) {
            // Play Store/TWA/PWA: sin candados ni upsell ni toasts premium
            if (hidePremiumLockUi) return
            return toast.error('Función Premium 🌟')
        }
        if (!lists.length) return toast.error('No hay datos para exportar')
        try {
            await generateShoppingExcel(lists)
            toast.success('Excel generado 📊')
        } catch {
            toast.error('Error al generar Excel')
        }
    }

    const filteredLists = lists.filter((l) => {
        const matchesSearch = l.name.toLowerCase().includes(searchTerm.toLowerCase())
        if (!matchesSearch) return false

        if (mode === 'personal') return true

        if (identityFilter === 'all') return true
        if (identityFilter === 'mine') return l.user_id === authUser?.id && l.world === 'personal'
        if (identityFilter === 'partner') return l.user_id !== authUser?.id && l.world === 'personal'
        if (identityFilter === 'joint') return l.world === 'joint'

        return true
    })
    const activeLists = filteredLists.filter((l) => l.status === 'active')
    const completedLists = filteredLists.filter((l) => l.status === 'completed')

    const totalRealSum = roundToCent(
        filteredLists.reduce((acc, l) => acc + l.total_real, 0)
    )

    const shoppingListHeaderRow = (
        <>

            <div className="flex items-center gap-2 w-full md:w-auto">
                {(!hidePremiumLockUi || isPremium) && (
                    <Button
                        variant="outline"
                        onClick={handleExportExcel}
                        className="h-10 gap-2 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50 bg-white dark:bg-slate-800 rounded-xl"
                    >
                        <Download size={16} />
                        <span className="hidden sm:inline">Excel</span>
                    </Button>
                )}
                {isPremium ? (
                    <Button
                        onClick={handleOpenCreateModal}
                        className={
                            isNext
                                ? 'h-10 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-500/20 font-bold text-sm'
                                : 'h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/20 font-bold text-sm'
                        }
                    >
                        <Plus size={18} className="mr-2" />
                        Nueva Lista
                    </Button>
                ) : (
                    <Button
                        onClick={() => setShowPremiumModal(true)}
                        className={
                            isNext
                                ? 'h-10 px-5 rounded-xl bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400 border border-dashed border-gray-300 dark:border-slate-600 hover:border-primary-400 hover:text-primary-600 font-bold text-sm'
                                : 'h-10 px-5 rounded-xl bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400 border border-dashed border-gray-300 dark:border-slate-600 hover:border-emerald-400 hover:text-emerald-500 font-bold text-sm'
                        }
                    >
                        <Lock size={16} className="mr-2" />
                        Nueva Lista
                    </Button>
                )}
            </div>
        </>
    )

    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
            {isNext ? (
                <>
                    <ScreenHeader
                        title="Lista de compras"
                        subtitle="Organiza tus compras y controla tu presupuesto."
                        showBack
                        icon={<ShoppingBag size={24} strokeWidth={2.25} />}
                    />
                    <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
                        {shoppingListHeaderRow}
                    </div>
                </>
            ) : (
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
                            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
                                <ShoppingBag className="text-emerald-600 dark:text-emerald-400" size={24} />
                            </div>
                            Lista de Compras
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400 mt-0.5 text-sm">
                            Organiza tus compras y controla tu presupuesto.
                        </p>
                    </div>
                    {shoppingListHeaderRow}
                </div>
            )}

            {lists.length > 0 && (
                <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm p-4 shadow-sm">
                    <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-0.5">Resumen</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/30">
                            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                                <ShoppingBag size={18} className="text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Activas</p>
                                <p className="text-xl font-bold text-gray-900 dark:text-white">{lists.filter((l) => l.status === 'active').length}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700">
                            <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                                <CheckCircle2 size={18} className="text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Completadas</p>
                                <p className="text-xl font-bold text-gray-900 dark:text-white">{lists.filter((l) => l.status === 'completed').length}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                                <TrendingUp size={18} className="text-amber-600 dark:text-amber-400" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Gasto total real</p>
                                <p className="text-xl font-bold text-gray-900 dark:text-white"><PrivacyMask>{formatMoney(totalRealSum)}</PrivacyMask></p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {lists.length > 5 && (
                <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 p-3">
                    <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2 px-0.5">Buscar</p>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <Input
                            placeholder="Buscar por nombre de lista..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10 h-11 rounded-xl border-0 bg-gray-100/80 dark:bg-slate-800/80 text-sm"
                        />
                    </div>
                </div>
            )}

            {isLoading ? (
                <SkeletonShoppingLists />
            ) : lists.length === 0 ? (
                <div className="text-center py-20 bg-gray-50/50 dark:bg-slate-900/30 rounded-3xl border-2 border-dashed border-gray-200 dark:border-slate-800">
                    <div className="mx-auto w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mb-6">
                        <ShoppingCart className="h-10 w-10 text-emerald-600" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                        Tu lista está vacía
                    </h3>
                    <p className="text-gray-500 mb-8 max-w-md mx-auto">
                        Crea tu primera lista de compras para llevar un control detallado de tus gastos y presupuesto.
                    </p>
                    <Button
                        onClick={() => {
                            if (!isPremium) {
                                setShowPremiumModal(true)
                                return
                            }
                            handleOpenCreateModal()
                        }}
                        className={`px-8 py-3 rounded-full text-lg shadow-xl ${
                            isPremium
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/20'
                                : 'bg-gray-100 dark:bg-slate-800 text-gray-400 border border-dashed border-gray-300 dark:border-slate-600'
                        }`}
                    >
                        {isPremium ? (
                            'Crear Primera Lista'
                        ) : (
                            <>
                                <Lock className="mr-1.5 h-4 w-4 inline" /> Crear Primera Lista
                            </>
                        )}
                    </Button>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Filtros de Identidad (Chips) */}
                    {mode === 'joint' && (
                        <div className="flex items-center gap-1.5 p-1 bg-gray-100/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-gray-200/50 dark:border-white/5 overflow-x-auto custom-scrollbar w-full sm:w-auto">
                            {[
                                { id: 'all', label: 'TODOS', icon: Users },
                                { id: 'mine', label: myName.toUpperCase(), icon: Users },
                                { id: 'partner', label: partnerName.toUpperCase(), icon: Users },
                                { id: 'joint', label: 'COMPARTIDO', icon: ShieldCheck }
                            ].map((btn) => (
                                <button
                                    key={btn.id}
                                    onClick={() => setIdentityFilter(btn.id as any)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black tracking-tight transition-all duration-200 whitespace-nowrap ${
                                        identityFilter === btn.id
                                            ? 'bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-sm scale-[1.02]'
                                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <btn.icon size={14} />
                                    {btn.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {activeLists.length > 0 && (
                        <section>
                            <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-0.5">Listas en curso</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {activeLists.map((list) => (
                                    <ShoppingListCard
                                        key={list.id}
                                        list={list}
                                        mode={mode}
                                        onClick={() => setSelectedList(list)}
                                        onEdit={handleOpenEditModal}
                                        onDelete={handleDeleteList}
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {completedLists.length > 0 && (
                        <section>
                            <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-0.5">Historial completado</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {completedLists.map((list) => (
                                    <ShoppingListCard
                                        key={list.id}
                                        list={list}
                                        mode={mode}
                                        onClick={() => setSelectedList(list)}
                                        onEdit={handleOpenEditModal}
                                        onDelete={handleDeleteList}
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            )}

            <Modal
                isOpen={isCreateModalOpen}
                onClose={() => {
                    setIsCreateModalOpen(false)
                    setEditingList(null)
                }}
                title={editingList ? 'Editar Lista de Compras' : 'Nueva Lista de Compras'}
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Nombre de la lista
                        </label>
                        <Input
                            placeholder="Ej. Supermercado Semanal, Fiesta..."
                            value={newListName}
                            onChange={(e) => setNewListName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveList()}
                            autoFocus
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Moneda
                        </label>
                        <select
                            value={newListCurrency}
                            onChange={(e) => setNewListCurrency(e.target.value as CurrencyCode)}
                            className="w-full text-center px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all font-bold appearance-none mb-4"
                        >
                            {userCurrencies.map((opt) => (
                                <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold">
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Fecha Programada
                        </label>
                        <Input
                            type="date"
                            value={scheduledDate}
                            onChange={(e) => setScheduledDate(e.target.value)}
                            className="!w-[88%] mx-auto md:!w-full text-center font-bold !flex !justify-center [&::-webkit-datetime-edit]:!w-fit [&::-webkit-datetime-edit]:!mx-auto"
                        />
                    </div>

                    {/* Selector de Ámbito: Personal vs Compartido */}
                    {mode === 'joint' && (
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1 flex items-center gap-2">
                                <Users size={16} className="text-emerald-500" />
                                ¿Para quién es esta lista?
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setNewListWorld('personal')}
                                    className={cn(
                                        "flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-black transition-all",
                                        newListWorld === 'personal'
                                            ? "bg-blue-50 dark:bg-blue-900/30 border-blue-500 text-blue-600 dark:text-blue-400 shadow-sm"
                                            : "bg-gray-50 dark:bg-slate-800/60 border-gray-200 dark:border-slate-700 text-gray-500 hover:bg-gray-100"
                                    )}
                                >
                                    <span className="text-base mb-0.5">👤</span>
                                    <span>Para Mí</span>
                                    <span className="text-[9px] font-normal text-gray-400">Personal</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setNewListWorld('joint')}
                                    className={cn(
                                        "flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-black transition-all",
                                        newListWorld === 'joint'
                                            ? "bg-indigo-50 dark:bg-indigo-900/30 border-indigo-500 text-indigo-600 dark:text-indigo-400 shadow-sm"
                                            : "bg-gray-50 dark:bg-slate-800/60 border-gray-200 dark:border-slate-700 text-gray-500 hover:bg-gray-100"
                                    )}
                                >
                                    <span className="text-base mb-0.5">👥</span>
                                    <span>Para Ambos</span>
                                    <span className="text-[9px] font-normal text-gray-400">Compartido</span>
                                </button>
                            </div>
                            <p className="text-[10px] text-zinc-400 ml-2 italic">
                                {newListWorld === 'personal' ? 'Solo aparecerá en tu panel personal.' : 'Todos en la casa podrán verla y colaborar.'}
                            </p>
                        </div>
                    )}

                    <div className="flex justify-end gap-3 mt-6">
                        <Button variant="outline" onClick={() => {
                            setIsCreateModalOpen(false)
                            setEditingList(null)
                        }}>
                            Cancelar
                        </Button>
                        <Button onClick={handleSaveList} className="bg-emerald-600 text-white hover:bg-emerald-700">
                            {editingList ? 'Guardar Cambios' : 'Crear Lista'}
                        </Button>
                    </div>
                </div>
            </Modal>

            <PremiumModal isOpen={showPremiumModal} onClose={() => setShowPremiumModal(false)} />
        </div>
    )
}

function ShoppingListCard({
    list,
    mode,
    onClick,
    onEdit,
    onDelete,
}: {
    list: ShoppingList
    mode: 'personal' | 'joint'
    onClick: () => void
    onEdit: (e: React.MouseEvent, list: ShoppingList) => void
    onDelete: (e: React.MouseEvent, id: string) => void
}) {
    const { user: authUser } = useAuth()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { formatExplicit } = useCurrency()
    const isCompleted = list.status === 'completed'
    const est = roundToCent(list.total_estimated)
    const real = roundToCent(list.total_real)
    const progressPct = est > 0 ? Math.min((real / est) * 100, 100) : 0

    const isMine = !list.user_id || list.user_id === authUser?.id
    const isJointList = list.world === 'joint'
    const isPartnerPersonal = mode === 'joint' && !isMine && !isJointList
    const ownerProfile = profiles?.find(p => p.id === list.user_id)
    const ownerName = ownerProfile?.full_name?.split(' ')[0] || (isMine ? 'Tú' : 'Pareja')

    // Colores según mundo y dueño
    const colorClass = isJointList
        ? 'bg-indigo-600 shadow-indigo-500/20'
        : isMine
            ? 'bg-blue-600 shadow-blue-500/20'
            : 'bg-purple-600 shadow-purple-500/20'

    const borderClass = isJointList
        ? 'border-indigo-100 dark:border-indigo-900/40 hover:border-indigo-200'
        : isMine
            ? 'border-blue-100 dark:border-blue-900/40 hover:border-blue-200'
            : 'border-purple-100 dark:border-purple-900/40 hover:border-purple-200'

    return (
        <Card
            className={cn(
                "group relative overflow-hidden cursor-pointer transition-all duration-300 border-2",
                isCompleted
                    ? 'bg-gray-50 dark:bg-slate-900/60 border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600 shadow-sm hover:shadow-md'
                    : `bg-white dark:bg-slate-800/90 shadow-md hover:shadow-xl hover:-translate-y-0.5 ${borderClass}`
            )}
            onClick={onClick}
        >
            {/* Barra superior: identifica tipo de lista */}
            <div
                className={cn(
                    "h-1.5 w-full",
                    isCompleted ? 'bg-gray-300 dark:bg-slate-600' : colorClass
                )}
            />

            <div className="p-5">
                <div className="flex justify-between items-start gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div
                            className={cn(
                                "w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-lg transition-transform group-hover:scale-110 duration-500",
                                isCompleted ? 'bg-gray-300 dark:bg-slate-600 text-gray-500' : `${colorClass} text-white`
                            )}
                        >
                            {isCompleted ? <CheckCircle2 size={24} /> : <ShoppingBag size={24} />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className={cn(
                                "text-lg font-bold truncate",
                                isCompleted ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-white'
                            )}>
                                {list.name}
                            </h3>
                            <div className="flex items-center gap-2 flex-wrap text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <Calendar size={12} className={list.scheduled_date ? 'text-emerald-500' : ''} />
                                    <span className={list.scheduled_date ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                                        {list.scheduled_date
                                            ? format(parseDateLocal(list.scheduled_date), 'd MMM yyyy', { locale: es })
                                            : format(new Date(list.created_at), 'd MMM yyyy', { locale: es })}
                                    </span>
                                </div>
                                
                                {mode === 'joint' && !isCompleted && (
                                    <div className="flex items-center gap-1 shrink-0">
                                        {isJointList ? (
                                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/50 text-indigo-600 dark:text-indigo-400 text-[9px] font-black uppercase tracking-wider">
                                                <ShieldCheck size={11} /> COMPARTIDO
                                            </span>
                                        ) : isMine ? (
                                            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800/50 text-blue-600 dark:text-blue-400 text-[9px] font-black uppercase tracking-wider">
                                                👤 {ownerName}
                                            </span>
                                        ) : (
                                            <div className="flex items-center gap-1">
                                                <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 border border-purple-100 dark:border-purple-800/50 text-purple-600 dark:text-purple-400 text-[9px] font-black uppercase tracking-wider">
                                                    👤 {ownerName}
                                                </span>
                                                <span className="px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-slate-800 border border-gray-200/60 dark:border-white/5 text-gray-500 text-[9px] font-black uppercase tracking-wider">
                                                    🔒 Solo lectura
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider hidden sm:inline">Abrir</span>
                        <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                            <ArrowRight size={16} />
                        </div>
                        {!isPartnerPersonal && (
                            <div className="flex items-center gap-0.5">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => onEdit(e, list)}
                                    className="text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 p-2 rounded-lg"
                                    aria-label="Editar lista"
                                >
                                    <Pencil size={16} />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => onDelete(e, list.id)}
                                    className="text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 p-2 rounded-lg"
                                    aria-label="Eliminar lista"
                                >
                                    <Trash2 size={16} />
                                </Button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="bg-gray-50 dark:bg-slate-900/80 rounded-xl p-4 space-y-3 border border-gray-100 dark:border-slate-800/50">
                    <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <span>Presupuesto</span>
                        <span className="text-slate-900 dark:text-white">
                            {formatExplicit(est, (list.currency as CurrencyCode) || 'PEN')}
                        </span>
                    </div>
                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                            className={`h-full transition-all duration-500 rounded-full ${
                                real > est && est > 0 ? 'bg-red-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                    <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <span>Gasto real</span>
                        <span className={real > est && est > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}>
                            {formatExplicit(real, (list.currency as CurrencyCode) || 'PEN')}
                        </span>
                    </div>
                </div>
            </div>
        </Card>
    )
}
