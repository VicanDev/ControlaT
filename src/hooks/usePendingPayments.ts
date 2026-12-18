import { useMemo } from 'react'
import { useSubscriptions } from './useDebtsAndSubscriptions'
import { parseDateLocal } from '../utils/dateParser'

function toLocalDate(dateStr: string): Date {
    if (!dateStr) return new Date()
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return parseDateLocal(dateStr)
    return new Date(dateStr)
}

import { useWorld } from '../context/WorldContext'

export function usePendingPayments() {
    const { mode } = useWorld()
    const { data: subscriptions = [], isLoading } = useSubscriptions(mode)

    const pendingSubs = useMemo(() => {
        if (!subscriptions) return []

        const today = new Date()
        const currentMonth = today.getMonth()
        const currentYear = today.getFullYear()
        const currentDay = today.getDate()

        return subscriptions.filter(sub => {
            if (!sub.active) return false
            // Safety net for legacy records where world might be null/undefined
            // Treat null world as 'personal' — never show them in joint mode
            const subWorld = (sub as any).world || 'personal'
            if (subWorld !== mode) return false

            const billingDay = sub.billing_day || 1

            // Case 1: Never paid
            if (!sub.last_payment_date) {
                return currentDay >= billingDay
            }

            // Case 2: Paid previously
            const lastPay = toLocalDate(sub.last_payment_date)
            const lastPayMonth = lastPay.getMonth()
            const lastPayYear = lastPay.getFullYear()

            // Monthly
            const isPaidThisMonth = lastPayMonth === currentMonth && lastPayYear === currentYear

            if (isPaidThisMonth) return false // Already paid this month

            if (sub.frequency === 'yearly') {
                if (currentYear > lastPayYear) {
                    const billingMonth = (sub.billing_month || 1) - 1
                    if (currentMonth > billingMonth || (currentMonth === billingMonth && currentDay >= billingDay)) {
                        return true
                    }
                }
                return false
            } else {
                // Not paid this month. Is it due yet?
                if (currentDay >= billingDay) {
                    return true
                }

                // Checks for "Missed Previous Months":
                const monthsDiff = (currentYear - lastPayYear) * 12 + (currentMonth - lastPayMonth)
                if (monthsDiff > 1) return true

                return false
            }
        })
    }, [subscriptions, mode])

    return {
        pendingSubs,
        count: pendingSubs.length,
        isLoading
    }
}
