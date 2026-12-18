import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Tag, Wallet, User, Users, ChevronDown, Check } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { transactionService } from '../../services/transactions'
import type { Category } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { useUserCurrencies } from '../../hooks/useUserCurrencies'
import type { CurrencyCode } from '../../types'
import { CategoryManageModal } from '../categories/CategoryManageModal'
import { useWorld } from '../../context/WorldContext'
import { cn } from '../../lib/utils'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface BudgetFormProps {
    initialData?: { categoryId: string; amount: number; currency?: CurrencyCode; world?: 'personal' | 'joint' }
    onSubmit: (data: { categoryId: string; amount: number; currency: CurrencyCode; world: 'personal' | 'joint' }) => Promise<void>
    onCancel: () => void
}

export function BudgetForm({ initialData, onSubmit, onCancel }: BudgetFormProps) {
    const { user } = useAuth()
    const { profile } = useProfile()
    const { mode } = useWorld()
    const { currency: defaultUserCurrency } = useCurrency()
    const userCurrencies = useUserCurrencies(initialData?.currency)
    
    const [loading, setLoading] = useState(false)
    const [amount, setAmount] = useState(initialData?.amount?.toString() || '')
    const [categoryId, setCategoryId] = useState(initialData?.categoryId || '')
    const [currency, setCurrency] = useState<CurrencyCode>(initialData?.currency || defaultUserCurrency)
    const [categories, setCategories] = useState<Category[]>([])
    const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false)
    
    // Dropdown State
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)

    const isJointWorld = mode === 'joint'
    const [world, setWorld] = useState<'personal' | 'joint'>(initialData?.world ?? (isJointWorld ? 'joint' : 'personal'))

    const loadCategories = useCallback(async () => {
        const data = await transactionService.getCategories(user?.id)
        setCategories(data.filter(c => c.type === 'expense'))
    }, [user?.id])

    useEffect(() => {
        void loadCategories()
    }, [loadCategories])

    // Sincronizar datos iniciales al abrir para editar
    useEffect(() => {
        if (initialData) {
            setAmount(initialData.amount !== undefined ? initialData.amount.toString() : '')
            setCategoryId(initialData.categoryId || '')
            if (initialData.currency) setCurrency(initialData.currency)
            if (initialData.world) setWorld(initialData.world)
        } else {
            setAmount('')
            setCategoryId('')
            setCurrency(defaultUserCurrency)
            setWorld(isJointWorld ? 'joint' : 'personal')
        }
    }, [initialData, defaultUserCurrency, isJointWorld])

    // Close dropdown on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside)
            document.addEventListener('touchstart', handleClickOutside)
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('touchstart', handleClickOutside)
        }
    }, [isOpen])

    const deduplicatedCategories = useMemo(() => {
        const seen = new Map<string, Category>()
        for (const c of categories) {
            const key = `${c.name.toLowerCase().trim()}|${c.type}`
            const existing = seen.get(key)
            if (!existing) {
                seen.set(key, c)
                continue
            }
            const currentUserId = user?.id ?? ''
            const aIsMine = c.user_id === currentUserId
            const bIsMine = existing.user_id === currentUserId
            if (aIsMine && !bIsMine) seen.set(key, c)
            else if (!aIsMine && bIsMine) { /* keep existing */ }
            else if (c.user_id == null && existing.user_id != null) seen.set(key, c)
        }
        return Array.from(seen.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }, [categories, user?.id])

    const selectedCategory = deduplicatedCategories.find(c => c.id === categoryId)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!categoryId || !amount) return
        setLoading(true)
        try {
            await onSubmit({
                categoryId,
                amount: parseFloat(amount),
                currency,
                world
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-slate-200 dark:border-slate-700 divide-y-2 divide-slate-200 dark:divide-slate-700 overflow-visible shadow-sm">
                
                {/* Categoría Selector Compacto (Custom Dropdown) */}
                <div className="p-3 bg-white dark:bg-slate-900 overflow-visible" ref={containerRef}>
                    <div className="flex justify-between items-center mb-2 px-1">
                        <label className="text-[11px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest flex items-center gap-2">
                           <Tag size={14} className="text-blue-500" /> Categoría
                        </label>
                        <button
                            type="button"
                            onClick={() => setManageCategoriesOpen(true)}
                            className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline px-1"
                        >
                            Gestionar
                        </button>
                    </div>

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setIsOpen(!isOpen)}
                            className={cn(
                                "w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all min-h-[52px]",
                                isOpen 
                                    ? "border-blue-500 bg-blue-50/10" 
                                    : "border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-slate-200 dark:hover:border-slate-700 disabled:opacity-50"
                            )}
                        >
                            {selectedCategory ? (
                                <div className="flex items-center gap-3">
                                    <span className="text-xl">{getCategoryEmoji(selectedCategory.icon)}</span>
                                    <span className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">
                                        {selectedCategory.name}
                                    </span>
                                </div>
                            ) : (
                                <span className="text-sm font-bold text-slate-400">Seleccionar categoría...</span>
                            )}
                            <ChevronDown size={20} className={cn("text-slate-400 transition-transform", isOpen ? "rotate-180" : "")} />
                        </button>

                        <AnimatePresence>
                            {isOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 5, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                    className="absolute top-full left-0 right-0 z-[100] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border-2 border-slate-100 dark:border-slate-800 max-h-60 overflow-y-auto p-2 no-scrollbar"
                                >
                                    {deduplicatedCategories.map(category => (
                                        <button
                                            key={category.id}
                                            type="button"
                                            onClick={() => {
                                                setCategoryId(category.id)
                                                setIsOpen(false)
                                            }}
                                            className={cn(
                                                "w-full flex items-center justify-between p-2.5 rounded-xl transition-all mb-1 last:mb-0",
                                                categoryId === category.id 
                                                    ? "bg-blue-600 text-white" 
                                                    : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="text-xl">{getCategoryEmoji(category.icon)}</span>
                                                <span className="text-xs font-black uppercase tracking-tight">{category.name}</span>
                                            </div>
                                            {categoryId === category.id && <Check size={14} strokeWidth={3} />}
                                        </button>
                                    ))}
                                    {deduplicatedCategories.length === 0 && (
                                        <div className="p-4 text-center text-xs text-slate-500 font-bold">Sin categorías</div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Monto y Moneda */}
                <div className="p-3 flex gap-4 bg-white dark:bg-slate-900">
                    <div className="flex-1">
                       <Input
                            label={
                                <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1 mb-1">
                                    <Wallet size={14} className="text-gray-400" />
                                    Límite Mensual
                                </span>
                            }
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            required
                            className="h-12 border-2 border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 focus:border-blue-500 focus:ring-0 shadow-none text-base font-black rounded-xl"
                        />
                    </div>
                    <div className="w-24 flex flex-col">
                        <label className="text-[11px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 ml-1">Moneda</label>
                        <select
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                            className="h-12 w-full bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl px-2 text-sm font-black text-slate-900 dark:text-white"
                        >
                            {userCurrencies.map((opt) => (
                                <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">{opt.value}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* World Toggle (Solo si estamos en un contexto mancomunado o editando uno) */}
                {mode === 'joint' && (
                    <div className="p-3 bg-slate-50 dark:bg-slate-950">
                        <label className="block text-[11px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3 ml-1 flex items-center gap-2">
                            <Users size={14} className="text-indigo-500" /> Destino del Presupuesto
                        </label>
                        <div className="flex p-1 bg-white dark:bg-slate-900 rounded-xl border-2 border-slate-100 dark:border-slate-800 shadow-inner gap-1">
                            <button
                                type="button"
                                onClick={() => setWorld('personal')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    world === 'personal'
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                                        : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                                )}
                            >
                                <User size={14} />
                                PARA {profile?.full_name?.split(' ')[0]?.toUpperCase() || 'MÍ'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setWorld('joint')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                                    world === 'joint'
                                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                                        : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                                )}
                            >
                                <Users size={14} />
                                PARA AMBOS (COMPARTIDO)
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <CategoryManageModal
                isOpen={manageCategoriesOpen}
                onClose={() => setManageCategoriesOpen(false)}
                type="expense"
                onChanged={loadCategories}
            />

            <div className="flex flex-col gap-3 pt-2">
                <Button 
                    type="submit" 
                    isLoading={loading} 
                    disabled={!categoryId || !amount}
                    className={cn(
                        "min-h-[52px] w-full text-base font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 rounded-xl",
                        isJointWorld 
                            ? "bg-indigo-600 hover:bg-indigo-700 text-white" 
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                    )}
                >
                    {initialData ? 'Actualizar Presupuesto' : 'Crear Presupuesto'}
                </Button>
                <button 
                    type="button" 
                    onClick={onCancel} 
                    className="py-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
                >
                    Cancelar y volver
                </button>
            </div>
        </form>
    )
}
