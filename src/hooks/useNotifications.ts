import { useMemo } from 'react'
import { useDebts, useSubscriptions } from './useDebtsAndSubscriptions'
import { useReminders } from './useReminders'
import { addMonths, addWeeks, addYears, differenceInDays, parseISO, startOfDay } from 'date-fns'
import { parseDateLocal } from '../utils/dateParser'

export type NotificationType = 'debt_overdue' | 'debt_urgent' | 'subscription_due' | 'subscription_overdue' | 'custom_reminder'
export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low'

export interface Notification {
    id: string
    type: NotificationType
    priority: NotificationPriority
    title: string
    message: string
    dueDate?: Date
    amount?: number
    currency?: string
    link: string
    panel: 'debts' | 'subscriptions' | 'goals' | 'budgets' | 'reminders'
    createdAt: Date
}

export function useNotifications() {
    const { data: debts = [] } = useDebts()
    const { data: subscriptions = [] } = useSubscriptions()
    const { reminders = [] } = useReminders()

    const notifications = useMemo(() => {
        const allNotifications: Notification[] = []
        const today = new Date()

        // === DEBT INSTALLMENT NOTIFICATIONS ===
        debts
            .filter(d => d.type === 'payable' && (d.status === 'active' || d.status === 'pending'))
            .forEach(debt => {
                const installmentCount = debt.installment_count || 1
                if (installmentCount <= 1) return // Skip single payments

                const installmentAmount = debt.total_amount / installmentCount
                const paidInstallments = Math.floor((debt.paid_amount || 0) / installmentAmount)
                const startDate = debt.start_date ? parseDateLocal(debt.start_date) : new Date(debt.created_at || new Date())
                const frequency = debt.installment_frequency || 'monthly'

                // Calculate all installment dates
                for (let i = paidInstallments; i < installmentCount; i++) {
                    let dueDate: Date
                    switch (frequency) {
                        case 'weekly':
                            dueDate = addWeeks(startDate, i)
                            break
                        case 'biweekly':
                            dueDate = addWeeks(startDate, i * 2)
                            break
                        case 'yearly':
                            dueDate = addYears(startDate, i)
                            break
                        case 'monthly':
                        default:
                            dueDate = addMonths(startDate, i)
                            break
                    }

                    const daysUntil = differenceInDays(dueDate, today)

                    // Only create notifications for next 7 days or overdue
                    if (daysUntil >= -30 && daysUntil <= 7) {
                        const isOverdue = daysUntil < 0

                        allNotifications.push({
                            id: `debt-${debt.id}-installment-${i + 1}`,
                            type: isOverdue ? 'debt_overdue' : 'debt_urgent',
                            priority: isOverdue ? 'critical' : daysUntil <= 1 ? 'high' : 'medium',
                            title: isOverdue
                                ? `Cuota vencida: ${debt.person}`
                                : `Próxima cuota: ${debt.person}`,
                            message: `Cuota ${i + 1}/${installmentCount} - ${isOverdue ? `Vencida hace ${Math.abs(daysUntil)} días` : daysUntil === 0 ? 'Vence hoy' : `Vence en ${daysUntil} ${daysUntil === 1 ? 'día' : 'días'}`}`,
                            dueDate,
                            amount: installmentAmount,
                            currency: debt.currency || 'PEN',
                            link: '/debts',
                            panel: 'debts',
                            createdAt: new Date()
                        })
                    }
                }
            })

        // === SUBSCRIPTION NOTIFICATIONS ===
        subscriptions
            .filter(s => s.active)
            .forEach(sub => {
                const billingDay = sub.billing_day || 1
                const today = new Date()
                const currentMonth = today.getMonth()
                const currentYear = today.getFullYear()

                // Calculate next billing date
                let nextBillingDate = new Date(currentYear, currentMonth, billingDay)
                if (today.getDate() > billingDay) {
                    nextBillingDate = new Date(currentYear, currentMonth + 1, billingDay)
                }

                const daysUntil = differenceInDays(nextBillingDate, today)

                // Notify 3 days before or if overdue
                if (daysUntil >= -7 && daysUntil <= 3) {
                    const isOverdue = daysUntil < 0

                    allNotifications.push({
                        id: `subscription-${sub.id}`,
                        type: isOverdue ? 'subscription_overdue' : 'subscription_due',
                        priority: isOverdue ? 'critical' : daysUntil === 0 ? 'high' : 'medium',
                        title: isOverdue
                            ? `Pago vencido: ${sub.description}`
                            : `Próximo pago: ${sub.description}`,
                        message: isOverdue
                            ? `Vencido hace ${Math.abs(daysUntil)} días`
                            : daysUntil === 0
                                ? 'Vence hoy'
                                : `Vence en ${daysUntil} ${daysUntil === 1 ? 'día' : 'días'}`,
                        dueDate: nextBillingDate,
                        amount: sub.amount,
                        currency: sub.currency || 'PEN',
                        link: '/subscriptions',
                        panel: 'subscriptions',
                        createdAt: new Date()
                    })
                }
            })

        // === RECORDATORIOS PERSONALIZADOS (alertas in-app para todos) ===
        reminders
            .filter(r => !r.completed_at)
            .forEach(r => {
                const reminderDate = startOfDay(parseISO(r.reminder_date))
                const today = startOfDay(new Date())
                const daysUntil = differenceInDays(reminderDate, today)
                if (daysUntil > 7) return
                const isOverdue = daysUntil < 0
                allNotifications.push({
                    id: `reminder-${r.id}`,
                    type: 'custom_reminder',
                    priority: isOverdue ? 'critical' : daysUntil <= 0 ? 'high' : 'medium',
                    title: isOverdue ? `Recordatorio vencido: ${r.title}` : `Recordatorio: ${r.title}`,
                    message: isOverdue
                        ? `Pasó hace ${Math.abs(daysUntil)} día(s)`
                        : daysUntil === 0 ? 'Es hoy' : `En ${daysUntil} día(s)`,
                    dueDate: reminderDate,
                    link: '/recordatorios',
                    panel: 'reminders',
                    createdAt: new Date(r.created_at)
                })
            })

        // Sort by priority, then by due date
        allNotifications.sort((a, b) => {
            const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
            if (a.priority !== b.priority) {
                return priorityOrder[a.priority] - priorityOrder[b.priority]
            }
            if (a.dueDate && b.dueDate) {
                return a.dueDate.getTime() - b.dueDate.getTime()
            }
            return 0
        })

        return allNotifications
    }, [debts, subscriptions, reminders])

    // Count by priority
    const counts = useMemo(() => {
        return {
            total: notifications.length,
            critical: notifications.filter(n => n.priority === 'critical').length,
            high: notifications.filter(n => n.priority === 'high').length,
            medium: notifications.filter(n => n.priority === 'medium').length,
            low: notifications.filter(n => n.priority === 'low').length
        }
    }, [notifications])

    return {
        notifications,
        counts,
        hasCritical: counts.critical > 0,
        hasAny: counts.total > 0
    }
}
