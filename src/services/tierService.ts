// =====================================================
// TIER SERVICE
// Manage user tiers and feature access
// =====================================================

import { supabase } from './supabase'
import { withRetry } from '../utils/supabaseRetry'
import { logger } from '../utils/logger'

export type UserTier = 'free' | 'premium'

export type SubscriptionStatus = 'active' | 'trial' | 'canceled' | 'expired'

export interface Subscription {
    id: string
    user_id: string
    tier: UserTier
    status: SubscriptionStatus
    trial_ends_at?: string
    current_period_start?: string
    current_period_end?: string
}

// Features que requieren Premium
export const PREMIUM_FEATURES = {
    ADVANCED_REPORTS: 'advanced_reports',
    AUTO_BUDGETS: 'auto_budgets',
    EXPORT_HISTORY: 'export_history',
    GEMINI_PRO: 'gemini_pro',
    ADVANCED_ANALYTICS: 'advanced_analytics',
    PRIORITY_SUPPORT: 'priority_support',
} as const

export const tierService = {
    /**
     * Get user's current tier
     */
    async getUserTier(userId: string): Promise<UserTier> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('tier')
                .eq('id', userId)
                .single()

            if (error) throw error
            return (data?.tier as UserTier) || 'free'
        } catch (error) {
            console.error('Error getting user tier:', error)
            return 'free' // Default to free on error
        }
    },

    /**
     * Get user's subscription details
     */
    async getSubscription(userId: string): Promise<Subscription | null> {
        try {
            const { data, error } = await supabase
                .from('user_subscriptions')
                .select('*')
                .eq('user_id', userId)
                .single()

            if (error) throw error
            return data
        } catch (error) {
            console.error('Error getting subscription:', error)
            return null
        }
    },

    /**
     * Check if user has premium tier
     */
    async isPremium(userId: string): Promise<boolean> {
        const tier = await this.getUserTier(userId)
        return tier === 'premium'
    },

    /**
     * Check if user is on trial (Deprecated - Always false in Freemium)
     */
    async isOnTrial(_userId: string): Promise<boolean> {
        return false
    },

    /**
     * Check if user has access to a specific feature
     */
    async hasFeatureAccess(userId: string, feature: string): Promise<boolean> {
        // Check if feature requires premium
        const premiumFeatures = Object.values(PREMIUM_FEATURES) as string[]

        if (!premiumFeatures.includes(feature)) {
            return true // Free feature, always accessible
        }

        // Check premium status
        const isPremium = await this.isPremium(userId)

        return isPremium
    },

    /**
     * Upgrade user to premium
     */
    async upgradeToPremium(userId: string): Promise<boolean> {
        try {
            await withRetry(async () => {
                const { error: profileError } = await supabase
                    .from('profiles')
                    .update({ tier: 'premium' })
                    .eq('id', userId)
                if (profileError) throw profileError
            })

            await withRetry(async () => {
                const { error: subscriptionError } = await supabase
                    .from('user_subscriptions')
                    .update({
                        tier: 'premium',
                        status: 'active',
                        current_period_start: new Date().toISOString(),
                        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                        updated_at: new Date().toISOString()
                    })
                    .eq('user_id', userId)
                if (subscriptionError) throw subscriptionError
            })

            logger.log('✅ User upgraded to premium:', userId)
            return true
        } catch (error) {
            logger.error('Error upgrading to premium:', error)
            return false
        }
    },

    /**
     * Start trial period (Deprecated - No-op)
     */
    async startTrial(_userId: string): Promise<boolean> {
        logger.log('ℹ️ Trial requested but disabled (Freemium Model active)')
        return true
    },

    /**
     * Get tier display name
     */
    getTierDisplayName(tier: UserTier): string {
        return tier === 'premium' ? 'Premium' : 'Free'
    },

    /**
     * Get tier badge color
     */
    getTierBadgeColor(tier: UserTier): string {
        return tier === 'premium' ? 'gold' : 'gray'
    }
}
