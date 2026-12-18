// =====================================================
// ShoppingMode - Detalle de lista con useShoppingListItems
// roundToCent, optimistic updates, Calidad Total
// =====================================================

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Trash2, Check, Tag, FileText, ChevronDown, HelpCircle, Lock, ShieldCheck, CheckCircle2, RotateCcw } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { InfoBadge } from '../ui/InfoBadge'
import { useAuth } from '../../context/AuthContext'
import { useAccountProfiles } from '../../hooks/useJointAccount'
import { cn } from '@/lib/utils'
import { shoppingService } from '../../services/shopping'
import { transactionService } from '../../services/transactions'
import type { ShoppingList, ShoppingItem } from '../../types/shopping'
import type { Category, CurrencyCode } from '../../types'
import { useCurrency, getCurrencySymbol } from '../../context/CurrencyContext'
import { useProfile } from '../../context/ProfileContext'
import { useGamification } from '../../features/gamification/context/GamificationContext'
import toast from 'react-hot-toast'
import { motion } from 'framer-motion'
import { validateShoppingItem, validateShoppingItemUpdate } from '../../schemas'
import { generateShoppingReport } from '../../utils/shoppingPdfGenerator'
import { todayLocal } from '../../utils/dateParser'
import { useShoppingListItems } from '../../hooks/useShoppingList'
import { roundToCent } from '../../utils/math'
import {
    detectCategorySlugFromText,
    DEFAULT_CATEGORY_SLUG,
} from '../../utils/categoryKeywords'
import { getCategoryEmoji } from '../../utils/categoryIcon'
import { ConvertToExpenseModal } from './ConvertToExpenseModal'
import { SkeletonShoppingItems } from '../ui/Skeleton'
import { CategoryManageModal } from '../categories/CategoryManageModal'
import { isIOS } from '../../utils/device'
import { useWorld } from '@/context/WorldContext'

interface ShoppingModeProps {
    list: ShoppingList
    onBack: () => void
    onSelectList?: (list: ShoppingList) => void
}

const UNIT_OPTIONS = [
    { value: 'un', label: 'un' },
    { value: 'kg', label: 'kg' },
    { value: 'g', label: 'g' },
    { value: 'L', label: 'L' },
    { value: 'ml', label: 'ml' },
    { value: 'm', label: 'm' },
    { value: 'Paq', label: 'Paq' },
]

export function ShoppingMode({ list, onBack, onSelectList }: ShoppingModeProps) {
    const queryClient = useQueryClient()
    const { formatExplicit, currency: baseCurrency } = useCurrency()
    const listCurrency = (list.currency || baseCurrency) as CurrencyCode
    const formatMoney = (val: number) => formatExplicit(val, listCurrency)
    const symbol = getCurrencySymbol(listCurrency)

    const { profile, isPremium } = useProfile()
    const { checkMission } = useGamification()
    const { mode } = useWorld()
    const { user: authUser } = useAuth()
    const { data: profiles } = useAccountProfiles(authUser?.id)

    const isMine = !list.user_id || list.user_id === authUser?.id
    const isJointList = list.world === 'joint'
    const isCompleted = list.status === 'completed'
    const isPartnerReadOnly = mode === 'joint' && !isMine && !isJointList
    const isReadOnly = isPartnerReadOnly || isCompleted
    const ownerProfile = profiles?.find(p => p.id === list.user_id)
    const ownerName = ownerProfile?.full_name?.split(' ')[0] || (isMine ? 'Tú' : 'Pareja')

    const [isDuplicating, setIsDuplicating] = useState(false)

    const { items, isLoading, updateItem, addItem, deleteItem } = useShoppingListItems(list.id)

    const [newItemName, setNewItemName] = useState('')
    const [newItemEstimate, setNewItemEstimate] = useState('')
    const [newItemUnit, setNewItemUnit] = useState('un')
    const [newItemQuantity, setNewItemQuantity] = useState('1')
    const [newItemCategory, setNewItemCategory] = useState<string>('')
    const [categories, setCategories] = useState<Category[]>([])
    const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false)
    const [itemToConvert, setItemToConvert] = useState<ShoppingItem | null>(null)

    const loadCategories = useCallback(async () => {
        try {
            const data = await transactionService.getCategories()
            if (data) {
                const expenseCats = data.filter((c) => c.type === 'expense')
                setCategories(expenseCats)
                setNewItemCategory((prev) => {
                    const stillExists = expenseCats.some((c) => c.id === prev)
                    if (expenseCats.length > 0 && (!prev || !stillExists)) return expenseCats[0].id
                    return prev
                })
            }
        } catch {
            console.error('Error loading categories')
        }
    }, [])

    useEffect(() => {
        void loadCategories()
    }, [loadCategories])

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadCategories()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [loadCategories])

    useEffect(() => {
        if (!newItemName.trim() || categories.length === 0) return
        const slug = detectCategorySlugFromText(newItemName)
        if (slug) {
            const cat = categories.find((c) => c.slug === slug)
            if (cat) {
                setNewItemCategory(cat.id)
            } else {
                const fallback =
                    categories.find((c) => c.slug === DEFAULT_CATEGORY_SLUG) ?? categories[0]
                if (fallback) setNewItemCategory(fallback.id)
            }
        }
    }, [newItemName, categories])

    const handleAddItem = async () => {
        if (isReadOnly || !newItemName.trim()) return
        const itemData = {
            list_id: list.id,
            name: newItemName,
            quantity: roundToCent(parseFloat(newItemQuantity) || 1),
            unit: newItemUnit,
            estimated_price: roundToCent(parseFloat(newItemEstimate) || 0),
            category_id: newItemCategory || null,
        }
        const validation = validateShoppingItem(itemData)
        if (!validation.success) {
            toast.error(validation.error.issues[0].message)
            return
        }
        try {
            await addItem(validation.data as Parameters<typeof addItem>[0])
            setNewItemName('')
            setNewItemEstimate('')
            setNewItemQuantity('1')
            setNewItemUnit('un')
            toast.success('Añadido')
        } catch {
            toast.error('Error al añadir')
        }
    }

    const handleUpdateQuantity = async (id: string, qty: number) => {
        if (isReadOnly || qty < 0) return
        try {
            await updateItem(id, { quantity: roundToCent(qty) })
        } catch {
            toast.error('Error al actualizar')
        }
    }

    const handleUpdatePrice = async (id: string, realPrice: number) => {
        if (isReadOnly) return
        const validation = validateShoppingItemUpdate({ real_price: realPrice })
        if (!validation.success) {
            toast.error('Precio inválido')
            return
        }
        const price = validation.data.real_price ?? 0
        try {
            await updateItem(id, { real_price: roundToCent(price) })
        } catch {
            toast.error('Error al actualizar')
        }
    }

    const handleUpdateEstimated = async (id: string, estPrice: number) => {
        if (isReadOnly) return
        try {
            await updateItem(id, { estimated_price: roundToCent(estPrice) })
        } catch {
            toast.error('Error al actualizar')
        }
    }

    const handleToggleCheck = async (id: string, current: boolean) => {
        if (isReadOnly) return
        try {
            await updateItem(id, { is_checked: !current })
            if (!current) {
                checkMission('COMPLETE_SHOPPING_ITEM')
                const item = items.find((i) => i.id === id)
                if (item) setItemToConvert(item)
            }
        } catch {
            toast.error('Error al actualizar')
        }
    }

    const handleDeleteItem = async (id: string) => {
        if (isReadOnly) return
        if (!confirm('¿Eliminar ítem?')) return
        try {
            await deleteItem(id)
        } catch {
            toast.error('Error al eliminar')
        }
    }

    const totals = useMemo(() => {
        const { estimated, real } = items.reduce(
            (acc, item) => ({
                estimated: acc.estimated + Number(item.estimated_price) * Number(item.quantity),
                real: acc.real + Number(item.real_price) * Number(item.quantity),
            }),
            { estimated: 0, real: 0 }
        )
        return {
            estimated: roundToCent(estimated),
            real: roundToCent(real),
        }
    }, [items])

    useEffect(() => {
        if (!isLoading) {
            shoppingService.updateListTotals(list.id, totals.estimated, totals.real)
        }
    }, [totals, list.id, isLoading])

    const handleFinishShopping = async () => {
        if (isReadOnly) return
        if (!confirm(`¿Finalizar compra por ${formatMoney(totals.real)}?`)) return
        try {
            await shoppingService.updateListStatus(list.id, 'completed')
            await transactionService.addTransaction({
                amount: totals.real,
                description: `Compra: ${list.name}`,
                date: todayLocal(),
                type: 'expense',
                category_id: null,
                user_id: profile?.id || '',
                currency: listCurrency,
                exchange_rate: 1,
                world: list.world
            })
            queryClient.invalidateQueries({ queryKey: ['transactions', mode], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats', mode] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview', mode] })
            queryClient.invalidateQueries({ queryKey: ['shopping-lists'] })
            toast.success('¡Compra registrada!')
            onBack()
        } catch {
            toast.error('Error al finalizar')
        }
    }

    const handleDuplicateList = async () => {
        setIsDuplicating(true)
        try {
            const duplicated = await shoppingService.duplicateList(list.id, `${list.name} (Copia)`)
            queryClient.invalidateQueries({ queryKey: ['shopping-lists'] })
            toast.success('¡Lista duplicada para una nueva compra! 🛒')
            if (onSelectList) {
                onSelectList(duplicated)
            } else {
                onBack()
            }
        } catch {
            toast.error('Error al duplicar lista')
        } finally {
            setIsDuplicating(false)
        }
    }

    const groupedItems = useMemo(() => {
        const groups: Record<string, ShoppingItem[]> = {}
        items.forEach((item) => {
            const catId = item.category_id || 'uncategorized'
            if (!groups[catId]) groups[catId] = []
            groups[catId].push(item)
        })
        return groups
    }, [items])

    const budgetPercent = totals.estimated > 0 ? (totals.real / totals.estimated) * 100 : 0
    const budgetColor =
        budgetPercent > 100 ? 'bg-red-500' : budgetPercent > 80 ? 'bg-amber-400' : 'bg-emerald-500'

    const colorClass = isJointList
        ? 'bg-indigo-600'
        : isMine
            ? 'bg-blue-600'
            : 'bg-purple-600'

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20">
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                {/* Barra de Color Premium */}
                <div className={cn("h-1.5 w-full", colorClass)} />
                
                <div className="max-w-3xl mx-auto px-4 py-3">
                    {/* Banner de Estado */}
                    {isCompleted ? (
                        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
                            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>Lista finalizada (Solo lectura como recibo histórico)</span>
                        </div>
                    ) : isPartnerReadOnly ? (
                        <div className="p-3 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 rounded-2xl flex items-center gap-2.5 text-purple-700 dark:text-purple-300 text-xs font-bold mb-3">
                            <Lock size={16} className="text-purple-600 dark:text-purple-400 shrink-0" />
                            <span>🔒 Lista personal de {ownerName} (Solo lectura)</span>
                        </div>
                    ) : null}

                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-4">
                            <Button variant="ghost" size="icon" onClick={onBack} className="rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                                <ArrowLeft size={20} />
                            </Button>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-xl font-bold truncate text-slate-900 dark:text-white">{list.name}</h2>
                                    <InfoBadge
                                        title="Lista de Compras Inteligente"
                                        description="Esta herramienta te permite planificar tus compras con precisión y controlar tus gastos en tiempo real."
                                        bulletPoints={[
                                            'Presupuesto Estimado: Define cuánto esperas gastar por cada artículo.',
                                            'Gasto Real: Registra el precio final al estar físicamente en la tienda.',
                                            'Comparativa en Vivo: Visualiza el ahorro o exceso de gasto al instante.',
                                            'Cálculo de Totales: La barra superior se actualiza automáticamente.',
                                        ]}
                                        icon={HelpCircle}
                                        className="mt-1"
                                    />
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {items.length} productos • {listCurrency}
                                    </p>
                                    {mode === 'joint' && (
                                        <div className="flex items-center gap-1 shrink-0">
                                            {isJointList ? (
                                                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/50 text-indigo-600 dark:text-indigo-400 text-[9px] font-black uppercase tracking-wider">
                                                    <ShieldCheck size={10} /> COMPARTIDO
                                                </span>
                                            ) : isMine ? (
                                                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800/50 text-blue-600 dark:text-blue-400 text-[9px] font-black uppercase tracking-wider">
                                                    👤 {ownerName}
                                                </span>
                                            ) : (
                                                <div className="flex items-center gap-1">
                                                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 border border-purple-100 dark:border-purple-800/50 text-purple-600 dark:text-purple-400 text-[9px] font-black uppercase tracking-wider">
                                                        👤 {ownerName}
                                                    </span>
                                                    <span className="px-1 py-0.5 rounded-md bg-gray-100 dark:bg-slate-800 border border-gray-200/60 dark:border-white/5 text-gray-500 text-[9px] font-black uppercase tracking-wider">
                                                        🔒 Solo lectura
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {isCompleted && (
                                <Button
                                    onClick={handleDuplicateList}
                                    disabled={isDuplicating}
                                    size="sm"
                                    className="h-9 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold px-3.5 shadow-sm transition-all active:scale-95"
                                >
                                    <RotateCcw size={14} className={isDuplicating ? 'animate-spin' : ''} />
                                    <span>{isDuplicating ? 'Duplicando...' : 'Volver a comprar'}</span>
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => generateShoppingReport(list, items, symbol)}
                                className="h-9 gap-2 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                                <FileText size={16} />
                                <span className="hidden sm:inline">PDF</span>
                            </Button>
                            {list.status === 'active' && !isReadOnly && (
                                <Button
                                    onClick={handleFinishShopping}
                                    size="sm"
                                    className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 rounded-full px-6 font-bold"
                                >
                                    Finalizar
                                </Button>
                            )}
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-600 dark:text-slate-300">Presupuesto: {formatMoney(totals.estimated)}</span>
                            <span
                                className={
                                    totals.real > totals.estimated ? 'text-red-500 dark:text-red-400 font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'
                                }
                            >
                                Gastado: {formatMoney(totals.real)}
                            </span>
                        </div>
                        <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <motion.div
                                className={`h-full ${budgetColor}`}
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(budgetPercent, 100)}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-3xl mx-auto px-4 py-6 space-y-8">
                {isPremium && !isReadOnly && (
                    <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                            <div className="sm:col-span-4">
                                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider ml-1 mb-1 block">
                                    Producto
                                </label>
                                <Input
                                    placeholder="¿Qué vas a comprar?..."
                                    value={newItemName}
                                    onChange={(e) => setNewItemName(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
                                    className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 h-12 rounded-2xl px-4 text-slate-900 dark:text-white placeholder:text-slate-400"
                                />
                            </div>
                            <div className="sm:col-span-2 relative">
                                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider ml-1 mb-1 block">
                                    Cantidad
                                </label>
                                <div className="flex gap-1.5">
                                    <input
                                        type="number"
                                        step="0.1"
                                        value={newItemQuantity}
                                        onChange={(e) => setNewItemQuantity(e.target.value)}
                                        className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 h-12 rounded-2xl text-center font-bold px-2 w-full min-w-0 outline-none text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm"
                                        placeholder="1"
                                    />
                                    <div className="relative shrink-0">
                                        <select
                                            value={newItemUnit}
                                            onChange={(e) => setNewItemUnit(e.target.value)}
                                            className="h-12 appearance-none bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl pl-2.5 pr-6 text-xs font-extrabold text-slate-700 dark:text-slate-200 outline-none cursor-pointer hover:border-emerald-500"
                                        >
                                            {UNIT_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown
                                            size={12}
                                            strokeWidth={3}
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="sm:col-span-2">
                                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider ml-1 mb-1 block">
                                    Precio Estimado
                                </label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    value={newItemEstimate}
                                    onChange={(e) => setNewItemEstimate(e.target.value)}
                                    className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 h-12 rounded-2xl px-4 text-slate-900 dark:text-white placeholder:text-slate-400"
                                />
                            </div>
                            <div className="sm:col-span-3">
                                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider ml-1 mb-1 block">
                                    Categoría
                                </label>
                                <div className="relative">
                                    <select
                                        value={newItemCategory}
                                        onChange={(e) => setNewItemCategory(e.target.value)}
                                        className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl px-3 pr-8 h-12 text-sm outline-none w-full font-bold text-slate-900 dark:text-white cursor-pointer hover:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 appearance-none transition-all"
                                    >
                                        <option value="" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">📦 Varios</option>
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                                                {getCategoryEmoji(c.icon)} {c.name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown
                                        size={14}
                                        strokeWidth={2.5}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"
                                    />
                                </div>
                            </div>
                            <div className="sm:col-span-1 flex gap-1.5">
                                <Button
                                    onClick={() => setManageCategoriesOpen(true)}
                                    size="icon"
                                    variant="outline"
                                    className="h-12 w-12 rounded-2xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
                                    title="Gestionar categorías"
                                >
                                    <Tag size={18} />
                                </Button>
                                <Button
                                    onClick={handleAddItem}
                                    size="icon"
                                    className="h-12 w-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 shadow-md shadow-emerald-500/20"
                                    title="Agregar ítem"
                                >
                                    <Plus size={20} />
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                <div className="space-y-4">
                    {isLoading ? (
                        <SkeletonShoppingItems />
                    ) : items.length === 0 ? (
                        <div className="text-center py-12 text-slate-400 dark:text-slate-500 font-medium">
                            No hay productos en esta lista.
                        </div>
                    ) : (
                        <>
                            {Object.entries(groupedItems).map(([catId, groupItems]) => {
                                const category = categories.find((c) => c.id === catId)
                                const groupTotal = roundToCent(
                                    groupItems.reduce(
                                        (sum, i) =>
                                            sum +
                                            (Number(i.real_price) > 0
                                                ? Number(i.real_price) * Number(i.quantity)
                                                : Number(i.estimated_price) * Number(i.quantity)),
                                        0
                                    )
                                )
                                return (
                                    <div
                                        key={catId}
                                        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm"
                                    >
                                        <div className="p-4 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-700 flex items-center justify-center text-lg shadow-sm">
                                                    {getCategoryEmoji(category?.icon, '📦')}
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                                                        {category?.name || 'Sin Categoría'}
                                                    </h3>
                                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                                        {groupItems.length} items
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="font-bold text-sm text-slate-900 dark:text-white">{formatMoney(groupTotal)}</p>
                                        </div>
                                        <div className="p-2 space-y-1">
                                            {groupItems.map((item) => (
                                                <ShoppingItemRow
                                                    key={item.id}
                                                    item={item}
                                                    listCurrency={listCurrency}
                                                    symbol={symbol}
                                                    onCheck={handleToggleCheck}
                                                    onPriceUpdate={handleUpdatePrice}
                                                    onEstimatedUpdate={handleUpdateEstimated}
                                                    onQuantityUpdate={handleUpdateQuantity}
                                                    onDelete={handleDeleteItem}
                                                    readOnly={!isPremium || isReadOnly}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )
                            })}
                        </>
                    )}
                </div>
            </div>

            <CategoryManageModal
                isOpen={manageCategoriesOpen}
                onClose={() => setManageCategoriesOpen(false)}
                type="expense"
                onChanged={loadCategories}
            />

            <ConvertToExpenseModal
                isOpen={!!itemToConvert}
                onClose={() => setItemToConvert(null)}
                item={itemToConvert}
                listCurrency={listCurrency}
                categories={categories}
            />
        </div>
    )
}

interface ShoppingItemRowProps {
    item: ShoppingItem
    listCurrency: CurrencyCode
    symbol: string
    onCheck: (id: string, current: boolean) => void
    onPriceUpdate: (id: string, realPrice: number) => void
    onEstimatedUpdate: (id: string, estPrice: number) => void
    onQuantityUpdate: (id: string, qty: number) => void
    onDelete: (id: string) => void
    readOnly: boolean
}

function ShoppingItemRow({
    item,
    listCurrency,
    symbol,
    onCheck,
    onPriceUpdate,
    onEstimatedUpdate,
    onQuantityUpdate,
    onDelete,
    readOnly,
}: ShoppingItemRowProps) {
    const { formatExplicit } = useCurrency()
    const hasRealPrice = Number(item.real_price) > 0
    const realTotal = roundToCent(Number(item.real_price) * Number(item.quantity))
    const estTotal = roundToCent(Number(item.estimated_price) * Number(item.quantity))
    const finalTotal = hasRealPrice ? realTotal : estTotal

    return (
        <div
            className={`p-4 rounded-3xl bg-white dark:bg-slate-900 border-2 transition-all mb-3 ${
                hasRealPrice ? 'border-emerald-500/20 shadow-md' : 'border-slate-100 dark:border-slate-800 shadow-sm'
            } ${item.is_checked ? 'opacity-60 grayscale-[0.5]' : ''}`}
        >
            <div className="flex items-center gap-3 mb-3">
                <button
                    onClick={() => !readOnly && onCheck(item.id, item.is_checked)}
                    disabled={readOnly}
                    className={`shrink-0 w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                        item.is_checked
                            ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg'
                            : 'border-slate-300 dark:border-slate-700'
                    } ${readOnly ? 'cursor-default opacity-80' : ''}`}
                >
                    {item.is_checked && <Check size={18} strokeWidth={4} />}
                </button>

                <div className="flex-1 min-w-0">
                    <p
                        className={`font-black text-sm leading-tight truncate ${
                            item.is_checked ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                        }`}
                    >
                        {item.name}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                            {item.quantity} {item.unit || 'un'}
                        </span>
                        <div className="w-1 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
                        <span
                            className={`text-xs font-black ${
                                hasRealPrice ? 'text-emerald-500' : 'text-slate-400 dark:text-slate-500'
                            }`}
                        >
                            {formatExplicit(finalTotal, listCurrency)}
                        </span>
                    </div>
                </div>

                <div
                    className={`flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200/50 dark:border-slate-700/50 ${
                        readOnly ? 'opacity-30 pointer-events-none' : ''
                    }`}
                >
                    <button
                        onClick={() => onQuantityUpdate(item.id, Math.max(0, Number(item.quantity) - 0.5))}
                        className="w-8 h-8 flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 font-black text-xs transition-all"
                    >
                        -
                    </button>
                    <button
                        onClick={() => onQuantityUpdate(item.id, Number(item.quantity) + 0.5)}
                        className="w-8 h-8 flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 font-black text-xs transition-all"
                    >
                        +
                    </button>
                </div>

                {!readOnly && (
                    <button
                        onClick={() => onDelete(item.id)}
                        className="w-10 h-10 flex items-center justify-center text-slate-300 hover:text-red-500 transition-all rounded-full"
                    >
                        <Trash2 size={16} />
                    </button>
                )}
            </div>

            <div
                className={`bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center gap-3 ${
                    readOnly ? 'opacity-50 pointer-events-none' : ''
                }`}
            >
                <div className="flex-1">
                    <div className="flex justify-between items-center mb-1 px-1">
                        <span className="text-[8px] font-black text-slate-500 dark:text-slate-300 uppercase tracking-tighter">
                            Estimado
                        </span>
                        <span className="text-[8px] font-black text-slate-400">
                            Total: {formatExplicit(estTotal, listCurrency)}
                        </span>
                    </div>
                    <div className="relative group">
                        <input
                            type="number"
                            readOnly={readOnly}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2 h-9 text-xs font-black text-slate-600 dark:text-slate-200 outline-none focus:border-blue-500/50 transition-all text-right pr-3"
                            value={item.estimated_price}
                            onChange={(e) =>
                                !readOnly && onEstimatedUpdate(item.id, parseFloat(e.target.value) || 0)
                            }
                            onFocus={(e) => e.target.select()}
                        />
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-[10px] font-black group-focus-within:text-blue-500/50">
                            {symbol}
                        </span>
                    </div>
                </div>

                <div className="h-4 w-4 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 border-t-2 border-r-2 border-slate-400 dark:border-slate-500 transform rotate-45 ml-[-1px]" />
                </div>

                <div className="flex-1">
                    <div className="flex justify-between items-center mb-1 px-1">
                        <span className="text-[8px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-tighter">
                            Real
                        </span>
                        <span className="text-[8px] font-black text-emerald-700 dark:text-emerald-500">
                            Total: {formatExplicit(realTotal, listCurrency)}
                        </span>
                    </div>
                    <div className="relative group">
                        <input
                            id={`price-${item.id}`}
                            type="number"
                            readOnly={readOnly}
                            className="w-full bg-white dark:bg-slate-900 border border-emerald-500/20 rounded-xl px-2 h-9 text-xs font-black text-emerald-600 dark:text-emerald-400 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all text-right pr-3"
                            value={item.real_price === 0 ? '' : item.real_price}
                            onChange={(e) =>
                                !readOnly && onPriceUpdate(item.id, parseFloat(e.target.value) || 0)
                            }
                            onFocus={(e) => e.target.select()}
                            placeholder="0.00"
                        />
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-emerald-400 dark:text-emerald-600 text-[10px] font-black group-focus-within:text-emerald-500">
                            {symbol}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    )
}
