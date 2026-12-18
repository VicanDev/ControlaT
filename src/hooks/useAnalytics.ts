import { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { analyticsService } from '../services/analytics'
import { ANALYTICS_EVENTS } from '../constants/analyticsEvents'
import { useTransactions } from './useTransactions'
import { useAccountProfiles } from './useJointAccount'
import type { Transaction } from '../types'

export const useAnalytics = () => {
    const trackEvent = (eventName: string, metadata?: any) => {
        analyticsService.trackEvent(eventName, metadata)
    }

    const trackClick = (elementId: string, details?: any) => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.CLICK, { element: elementId, ...details })
    }

    const trackFeature = (featureName: string, success: boolean = true) => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.FEATURE_USE, { feature: featureName, success })
    }

    return { trackEvent, trackClick, trackFeature }
}

// Hook to automatically track page views
export const usePageTracking = () => {
    const location = useLocation()

    useEffect(() => {
        analyticsService.trackEvent(ANALYTICS_EVENTS.PAGE_VIEW, { path: location.pathname })
    }, [location])
}

// Hook to aggregate spending by member (for Battle of Contributions)
export const useMemberStats = (userId?: string, memberIds: string[] = []) => {
    const { data: transactions = [] } = useTransactions({ limit: 0 })
    const { data: profiles } = useAccountProfiles(userId)

    const stats = useMemo(() => {
        if (!transactions.length) return []

        // 1. Identify all relevant user IDs (owner + family)
        const allUserIds = [userId, ...memberIds].filter(Boolean) as string[]

        // 2. Aggregate expenses by user
        const memberExpenses: Record<string, number> = {}

        transactions.forEach((tx: Transaction) => {
            if (tx.type === 'expense' && allUserIds.includes(tx.user_id)) {
                memberExpenses[tx.user_id] = (memberExpenses[tx.user_id] || 0) + Number(tx.amount)
            }
        })

        // 3. Map to array
        return Object.entries(memberExpenses).map(([uid, total]) => {
            const profile = profiles?.find((p: any) => p.id === uid)
            return {
                userId: uid,
                userName: profile?.full_name || 'Usuario',
                totalExpenses: total
            }
        }).sort((a, b) => b.totalExpenses - a.totalExpenses)

    }, [transactions, userId, memberIds, profiles])

    return { data: stats }
}
