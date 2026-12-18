// =====================================================
// ConvertToExpenseModal - Convertir ítem comprado en gasto
// Hereda monto y categoría. Resuelve por slug si no hay category_id.
// Fallback: selector manual cuando no hay coincidencia.
// =====================================================

import { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { transactionService } from '../../services/transactions'
import { useQueryClient } from '@tanstack/react-query'
import { useProfile } from '../../context/ProfileContext'
import { useCurrency } from '../../context/CurrencyContext'
import toast from 'react-hot-toast'
import type { ShoppingItem } from '../../types/shopping'
import type { CurrencyCode } from '../../types'
import type { Category } from '../../types'
import { todayLocal } from '../../utils/dateParser'
import { roundToCent } from '../../utils/math'
import {
    detectCategorySlugFromText,
    DEFAULT_CATEGORY_SLUG,
} from '../../utils/categoryKeywords'
import { Receipt } from 'lucide-react'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface ConvertToExpenseModalProps {
    isOpen: boolean
    onClose: () => void
    item: ShoppingItem | null
    listCurrency: CurrencyCode
    categories: Category[]
    onSuccess?: () => void
}

function resolveCategoryId(
    item: ShoppingItem,
    categories: Category[]
): string | null {
    if (item.category_id && categories.some((c) => c.id === item.category_id)) {
        return item.category_id
    }
    const slug = detectCategorySlugFromText(item.name)
    const slugToUse = slug ?? DEFAULT_CATEGORY_SLUG
    const bySlug = categories.find((c) => c.slug === slugToUse)
    if (bySlug) return bySlug.id
    const fallback = categories.find((c) => c.slug === DEFAULT_CATEGORY_SLUG) ?? categories[0]
    return fallback?.id ?? null
}

export function ConvertToExpenseModal({
    isOpen,
    onClose,
    item,
    listCurrency,
    categories,
    onSuccess,
}: ConvertToExpenseModalProps) {
    const queryClient = useQueryClient()
    const { profile } = useProfile()
    const { formatExplicit } = useCurrency()
    const [loading, setLoading] = useState(false)
    const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)

    useEffect(() => {
        if (item && categories.length > 0) {
            setSelectedCategoryId(resolveCategoryId(item, categories))
        }
    }, [item?.id, categories, item?.name, item?.category_id])

    if (!item) return null

    const hasRealPrice = Number(item.real_price) > 0
    const amount = roundToCent(
        hasRealPrice
            ? Number(item.real_price) * Number(item.quantity)
            : Number(item.estimated_price) * Number(item.quantity)
    )
    const category = selectedCategoryId
        ? categories.find((c) => c.id === selectedCategoryId)
        : null

    const handleConvert = async () => {
        if (amount <= 0) {
            toast.error('El monto debe ser mayor a 0')
            return
        }
        const userId = profile?.id
        if (!userId) {
            toast.error('Sesión no encontrada')
            return
        }

        setLoading(true)
        try {
            await transactionService.addTransaction({
                amount,
                description: item.name,
                date: todayLocal(),
                type: 'expense',
                category_id: selectedCategoryId,
                user_id: userId,
                currency: listCurrency,
                exchange_rate: 1,
            })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            toast.success('Gasto registrado')
            onSuccess?.()
            onClose()
        } catch {
            toast.error('Error al registrar gasto')
        } finally {
            setLoading(false)
        }
    }

    const handleSkip = () => {
        onClose()
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="¿Convertir en gasto?">
            <div className="space-y-4">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <Receipt size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
                        <p className="text-sm text-slate-500">
                            {item.quantity} {item.unit || 'un'}
                        </p>
                        <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1">
                            {formatExplicit(amount, listCurrency)}
                        </p>
                        {category && (
                            <p className="text-xs text-slate-400 mt-0.5">
                                {getCategoryEmoji(category.icon)} {category.name}
                            </p>
                        )}
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                        Categoría
                    </label>
                    <select
                        value={selectedCategoryId ?? ''}
                        onChange={(e) => setSelectedCategoryId(e.target.value || null)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500/30"
                    >
                        <option value="">Sin categoría</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {getCategoryEmoji(c.icon)} {c.name}
                            </option>
                        ))}
                    </select>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-400">
                    ¿Registrar este ítem como gasto real en tus transacciones?
                </p>

                <div className="flex gap-3 pt-2">
                    <Button variant="outline" className="flex-1" onClick={handleSkip} disabled={loading}>
                        No, gracias
                    </Button>
                    <Button
                        className="flex-1 bg-emerald-500 text-white hover:bg-emerald-600"
                        onClick={handleConvert}
                        isLoading={loading}
                    >
                        Registrar gasto
                    </Button>
                </div>
            </div>
        </Modal>
    )
}
