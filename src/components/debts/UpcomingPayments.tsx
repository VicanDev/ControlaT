import { useEffect, useState, useCallback } from 'react'
import { Calendar, Clock, AlertCircle } from 'lucide-react'
import { debtService } from '../../services/debts'
import type { Debt } from '../../types/debt'
import { getCurrencySymbol } from '../../context/CurrencyContext'
import { addMonths, addWeeks, addYears, format, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { motion, AnimatePresence } from 'framer-motion'
import { parseDateLocal } from '../../utils/dateParser'
import { isIOS } from '../../utils/device'
import { useWorld } from '../../context/WorldContext'

interface InstallmentPayment {
    debtId: string
    debtPerson: string
    installmentNumber: number
    totalInstallments: number
    amount: number
    currency: string
    dueDate: Date
    daysUntil: number
    status: 'overdue' | 'today' | 'thisWeek' | 'upcoming'
}

function calculateInstallmentDates(debt: Debt): Date[] {
    const dates: Date[] = []
    const startDate = debt.start_date ? parseDateLocal(debt.start_date) : new Date(debt.created_at!)
    const count = debt.installment_count || 1
    const frequency = debt.installment_frequency || 'monthly'

    for (let i = 0; i < count; i++) {
        let date: Date
        switch (frequency) {
            case 'weekly':
                date = addWeeks(startDate, i)
                break
            case 'biweekly':
                date = addWeeks(startDate, i * 2)
                break
            case 'yearly':
                date = addYears(startDate, i)
                break
            case 'monthly':
            default:
                date = addMonths(startDate, i)
                break
        }
        dates.push(date)
    }

    return dates
}

export function UpcomingPayments() {
    const [payments, setPayments] = useState<InstallmentPayment[]>([])
    const [loading, setLoading] = useState(true)
    const { mode } = useWorld()

    const loadUpcomingPayments = useCallback(async () => {
        try {
            setLoading(true)
            const debts = await debtService.getDebts(mode)

            // Filter only active payables (debts I owe)
            const activeDebts = debts.filter(d =>
                d.type === 'payable' &&
                (d.status === 'active' || d.status === 'pending') &&
                (d.installment_count || 1) > 1
            )

            const allPayments: InstallmentPayment[] = []
            const today = new Date()

            for (const debt of activeDebts) {
                const installmentDates = calculateInstallmentDates(debt)
                const installmentAmount = debt.total_amount / (debt.installment_count || 1)
                const paidInstallments = Math.floor((debt.paid_amount || 0) / installmentAmount)

                installmentDates.forEach((date, index) => {
                    // Skip already paid installments
                    if (index < paidInstallments) return

                    const daysUntil = differenceInDays(date, today)

                    // CRITICAL: Only show URGENT payments (next 3 days or overdue within 30 days)
                    // This prevents widget from always appearing in Vista General
                    if (daysUntil >= -30 && daysUntil <= 3) {
                        let status: InstallmentPayment['status']
                        if (daysUntil < 0) status = 'overdue'
                        else if (daysUntil === 0) status = 'today'
                        else if (daysUntil <= 7) status = 'thisWeek'
                        else status = 'upcoming'

                        allPayments.push({
                            debtId: debt.id,
                            debtPerson: debt.person,
                            installmentNumber: index + 1,
                            totalInstallments: debt.installment_count || 1,
                            amount: installmentAmount,
                            currency: debt.currency || 'PEN',
                            dueDate: date,
                            daysUntil,
                            status
                        })
                    }
                })
            }

            // Sort by date (most urgent first)
            allPayments.sort((a, b) => a.daysUntil - b.daysUntil)

            setPayments(allPayments.slice(0, 5)) // Show top 5
        } catch (error) {
            console.error('Error loading upcoming payments:', error)
        } finally {
            setLoading(false)
        }
    }, [mode])

    useEffect(() => {
        const run = () => void loadUpcomingPayments()
        if (isIOS()) {
            const t = setTimeout(run, 600)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [loadUpcomingPayments, mode])

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadUpcomingPayments()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [loadUpcomingPayments])

    const getStatusConfig = (status: InstallmentPayment['status']) => {
        switch (status) {
            case 'overdue':
                return {
                    bg: 'bg-red-50 dark:bg-red-900/10',
                    border: 'border-red-200 dark:border-red-900/30',
                    text: 'text-red-700 dark:text-red-400',
                    icon: 'text-red-500',
                    badge: 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400'
                }
            case 'today':
                return {
                    bg: 'bg-amber-50 dark:bg-amber-900/10',
                    border: 'border-amber-200 dark:border-amber-900/30',
                    text: 'text-amber-700 dark:text-amber-400',
                    icon: 'text-amber-500',
                    badge: 'bg-amber-100 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400'
                }
            case 'thisWeek':
                return {
                    bg: 'bg-blue-50 dark:bg-blue-900/10',
                    border: 'border-blue-200 dark:border-blue-900/30',
                    text: 'text-blue-700 dark:text-blue-400',
                    icon: 'text-blue-500',
                    badge: 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                }
            default:
                return {
                    bg: 'bg-gray-50 dark:bg-slate-800',
                    border: 'border-gray-200 dark:border-slate-700',
                    text: 'text-gray-700 dark:text-gray-300',
                    icon: 'text-gray-500',
                    badge: 'bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300'
                }
        }
    }

    const getStatusLabel = (payment: InstallmentPayment) => {
        if (payment.status === 'overdue') return `Vencida hace ${Math.abs(payment.daysUntil)} días`
        if (payment.status === 'today') return '¡Hoy!'
        if (payment.daysUntil === 1) return 'Mañana'
        if (payment.daysUntil <= 7) return `En ${payment.daysUntil} días`
        return format(payment.dueDate, 'dd MMM', { locale: es })
    }

    if (loading) {
        return (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-gray-200 dark:border-slate-700">
                <div className="animate-pulse space-y-4">
                    <div className="h-6 bg-gray-200 dark:bg-slate-700 rounded w-1/3"></div>
                    <div className="h-20 bg-gray-200 dark:bg-slate-700 rounded"></div>
                </div>
            </div>
        )
    }

    // Don't render widget if no urgent payments
    // This keeps Vista General clean
    if (payments.length === 0) {
        return null
    }

    return (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-gray-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-xl">
                        <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="font-bold text-gray-900 dark:text-white">Próximas Cuotas</h3>
                </div>
                <span className="text-xs font-bold text-gray-400 bg-gray-100 dark:bg-slate-800 px-2 py-1 rounded-full">
                    {payments.length} {payments.length === 1 ? 'pago' : 'pagos'}
                </span>
            </div>

            <div className="space-y-3">
                <AnimatePresence>
                    {payments.map((payment, index) => {
                        const config = getStatusConfig(payment.status)
                        return (
                            <motion.div
                                key={`${payment.debtId}-${payment.installmentNumber}`}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.1 }}
                                className={`p-4 rounded-2xl border ${config.bg} ${config.border} transition-all hover:shadow-md cursor-pointer`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <p className="font-bold text-sm text-gray-900 dark:text-white">
                                                {payment.debtPerson}
                                            </p>
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${config.badge}`}>
                                                Cuota {payment.installmentNumber}/{payment.totalInstallments}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Calendar className={`w-3.5 h-3.5 ${config.icon}`} />
                                            <p className={`text-xs font-medium ${config.text}`}>
                                                {getStatusLabel(payment)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-lg font-black text-gray-900 dark:text-white">
                                            {getCurrencySymbol(payment.currency as any)} {payment.amount.toFixed(2)}
                                        </p>
                                        {payment.status === 'overdue' && (
                                            <div className="flex items-center gap-1 mt-1">
                                                <AlertCircle className="w-3 h-3 text-red-500" />
                                                <span className="text-[10px] font-bold text-red-600 dark:text-red-400">
                                                    VENCIDA
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        )
                    })}
                </AnimatePresence>
            </div>
        </div>
    )
}
