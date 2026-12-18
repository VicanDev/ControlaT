import { useState, useEffect, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { useCurrency } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../types'
import { useUserCurrencies } from '../../hooks/useUserCurrencies'
import { CategoryManageModal } from '../categories/CategoryManageModal'
import { Tag, Share2, User } from 'lucide-react'
import { isIOS } from '../../utils/device'
import { useProfile } from '../../context/ProfileContext'
import { useAccountProfiles } from '../../hooks/useJointAccount'
import { useAuth } from '../../context/AuthContext'
import { useCategories } from '../../hooks/useCategories'
import { useQueryClient } from '@tanstack/react-query'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface SubscriptionFormProps {
    initialData?: {
        description: string
        amount: number
        category_id: string
        billing_day: number
        frequency?: 'monthly' | 'yearly'
        currency?: CurrencyCode
        world?: 'personal' | 'joint'
    }
    onSubmit: (data: any) => Promise<void>
    onCancel: () => void
}

export function SubscriptionForm({ initialData, onSubmit, onCancel }: SubscriptionFormProps) {
    const { user } = useAuth()
    const queryClient = useQueryClient()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const isJointAccount = Boolean(profiles && profiles.length > 1)
    const { currency: userCurrency } = useCurrency()
    const userCurrencies = useUserCurrencies((initialData as any)?.currency)
    const [loading, setLoading] = useState(false)
    const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false)

    // Categories hook
    const { data: allCategories = [], refetch: refetchCategories } = useCategories(user?.id)
    const categories = useMemo(() => {
        return allCategories.filter(c => c.type === 'expense')
    }, [allCategories])

    // Form state
    const [description, setDescription] = useState(initialData?.description || '')
    const [amount, setAmount] = useState(initialData?.amount?.toString() || '')
    const [categoryId, setCategoryId] = useState(initialData?.category_id || '')
    const [billingDay, setBillingDay] = useState(initialData?.billing_day?.toString() || '1')
    const [billingMonth, setBillingMonth] = useState<string>((initialData as any)?.billing_month?.toString() || '1')
    const [frequency, setFrequency] = useState<'monthly' | 'yearly'>((initialData as any)?.frequency || 'monthly')
    const [currency, setCurrency] = useState((initialData as any)?.currency || userCurrency)
    const [world, setWorld] = useState<'personal' | 'joint'>(initialData?.world || 'personal')

    // iOS PWA: al volver con el modal abierto, refrescar categorías
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void refetchCategories()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [refetchCategories])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        try {
            await onSubmit({
                description,
                amount: parseFloat(amount),
                category_id: categoryId || null,
                billing_day: parseInt(billingDay),
                billing_month: frequency === 'yearly' ? parseInt(billingMonth) : null,
                frequency,
                active: true,
                currency, // Add currency to payload
                world
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-purple-50/50 dark:bg-purple-900/10 p-4 rounded-xl border border-purple-100 dark:border-purple-800/30">
                <p className="text-sm text-purple-800 dark:text-purple-300">
                    📅 Los pagos recurrentes se crearán automáticamente cada {frequency === 'monthly' ? 'mes' : 'año'} en la fecha indicada.
                </p>
            </div>

            {/* Ámbito de la Suscripción (Solo en cuenta mancomunada) */}
            {isJointAccount && (
                <div className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-2xl border-2 border-dashed border-gray-200 dark:border-slate-700">
                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">
                        Ámbito de la Suscripción
                    </label>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setWorld('personal')}
                            className={cn(
                                "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all",
                                world === 'personal'
                                    ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-sm ring-1 ring-black/5'
                                    : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800'
                            )}
                        >
                            <User size={14} />
                            Para {profile?.full_name?.split(' ')[0] || 'Mí'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setWorld('joint')}
                            className={cn(
                                "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all",
                                world === 'joint'
                                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm ring-1 ring-black/5'
                                    : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800'
                            )}
                        >
                            <Share2 size={14} />
                            Para Ambos
                        </button>
                    </div>
                </div>
            )}

            <Input
                label="Nombre del Servicio"
                placeholder="Ej: Netflix, Disney+, Gimnasio..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
            />

            <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Frecuencia de Pago</label>
                <div className="grid grid-cols-2 gap-2 bg-gray-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                        type="button"
                        onClick={() => setFrequency('monthly')}
                        className={`py-2 px-4 rounded-lg text-sm font-medium transition-all ${frequency === 'monthly'
                            ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                            }`}
                    >
                        Mensual
                    </button>
                    <button
                        type="button"
                        onClick={() => setFrequency('yearly')}
                        className={`py-2 px-4 rounded-lg text-sm font-medium transition-all ${frequency === 'yearly'
                            ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                            }`}
                    >
                        Anual
                    </button>
                </div>
            </div>



            <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Moneda del Servicio</label>
                <div className="relative">
                    <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="flex h-12 w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-white font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 transition-all cursor-pointer appearance-none"
                        required
                    >
                        {userCurrencies.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white font-semibold">
                                {opt.label}
                            </option>
                        ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                        {frequency === 'monthly' ? 'Monto Mensual' : 'Monto Anual'}
                    </label>
                    <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        required
                        className="font-bold text-lg"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Día de Cobro</label>
                    <div className="relative">
                        <select
                            value={billingDay}
                            onChange={(e) => setBillingDay(e.target.value)}
                            className="flex h-12 w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 transition-all cursor-pointer"
                            required
                        >
                            {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                                <option key={day} value={day}>Día {day}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Month selector - only for yearly subscriptions */}
            {
                frequency === 'yearly' && (
                    <div className="space-y-2">
                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Mes de Cobro</label>
                        <div className="relative">
                            <select
                                value={billingMonth}
                                onChange={(e) => setBillingMonth(e.target.value)}
                                className="flex h-12 w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 transition-all cursor-pointer"
                                required
                            >
                                <option value="1">Enero</option>
                                <option value="2">Febrero</option>
                                <option value="3">Marzo</option>
                                <option value="4">Abril</option>
                                <option value="5">Mayo</option>
                                <option value="6">Junio</option>
                                <option value="7">Julio</option>
                                <option value="8">Agosto</option>
                                <option value="9">Septiembre</option>
                                <option value="10">Octubre</option>
                                <option value="11">Noviembre</option>
                                <option value="12">Diciembre</option>
                            </select>
                        </div>
                    </div>
                )
            }

            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Categoría</label>
                    <button
                        type="button"
                        onClick={() => setManageCategoriesOpen(true)}
                        className="text-xs font-medium text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
                    >
                        <Tag size={12} /> Gestionar categorías
                    </button>
                </div>
                <div className="relative">
                    <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="flex h-12 w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 transition-all cursor-pointer"
                        required
                    >
                        <option value="">Seleccionar categoría</option>
                        {categories.map(category => (
                            <option key={category.id} value={category.id}>
                                {getCategoryEmoji(category.icon)} {category.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            <CategoryManageModal
                isOpen={manageCategoriesOpen}
                onClose={() => setManageCategoriesOpen(false)}
                type="expense"
                onChanged={() => {
                    queryClient.invalidateQueries({ queryKey: ['categories'] })
                    void refetchCategories()
                }}
            />



            <div className="flex gap-3 pt-6">
                <Button type="button" variant="ghost" onClick={onCancel} className="flex-1 py-6">
                    Cancelar
                </Button>
                <Button
                    type="submit"
                    isLoading={loading}
                    className="flex-1 py-6 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-500/20 border-0"
                >
                    {initialData ? 'Actualizar Pago' : 'Crear Pago'}
                </Button>
            </div>
        </form >
    )
}
