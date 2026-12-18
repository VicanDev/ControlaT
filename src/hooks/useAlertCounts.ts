import { useMemo } from 'react'
import { useNotifications } from './useNotifications'

export type PanelName = 'debts' | 'subscriptions' | 'goals' | 'budgets' | 'reminders'

export function useAlertCounts() {
    const { notifications } = useNotifications()

    const counts = useMemo(() => {
        const byPanel: Record<PanelName, number> = {
            debts: 0,
            subscriptions: 0,
            goals: 0,
            budgets: 0,
            reminders: 0
        }

        notifications.forEach(notification => {
            byPanel[notification.panel]++
        })

        return byPanel
    }, [notifications])

    const totalAlerts = useMemo(() => {
        return Object.values(counts).reduce((sum, count) => sum + count, 0)
    }, [counts])

    return {
        counts,
        totalAlerts,
        hasAlerts: totalAlerts > 0
    }
}
