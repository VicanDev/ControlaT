// =====================================================
// CONTROLAT - REALTIME SERVICE
// Supabase Realtime para sincronización instantánea
// =====================================================

import { supabase } from './supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE'

export interface RealtimePayload<T = any> {
    eventType: RealtimeEvent
    new: T
    old: T
    table: string
}

export const realtimeService = {
    /**
     * Subscribe to transactions changes
     */
    subscribeToTransactions(
        userId: string,
        callback: (payload: RealtimePayload) => void
    ): () => void {
        const channel = supabase
            .channel(`transactions:${userId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'transactions'
                },
                (payload) => {
                    callback({
                        eventType: payload.eventType as RealtimeEvent,
                        new: payload.new,
                        old: payload.old,
                        table: 'transactions'
                    })
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    },

    /**
     * Subscribe to account members changes
     */
    subscribeToAccountMembers(
        accountOwnerId: string,
        callback: (payload: RealtimePayload) => void
    ): () => void {
        const channel = supabase
            .channel(`members:${accountOwnerId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'account_members',
                    filter: `account_owner_id=eq.${accountOwnerId}`
                },
                (payload) => {
                    callback({
                        eventType: payload.eventType as RealtimeEvent,
                        new: payload.new,
                        old: payload.old,
                        table: 'account_members'
                    })
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    },

    /**
     * Subscribe to invitations
     */
    subscribeToInvitations(
        userEmail: string,
        callback: (payload: RealtimePayload) => void
    ): () => void {
        const channel = supabase
            .channel(`invitations:${userEmail}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'invitations',
                    filter: `invitee_email=eq.${userEmail}`
                },
                (payload) => {
                    callback({
                        eventType: payload.eventType as RealtimeEvent,
                        new: payload.new,
                        old: payload.old,
                        table: 'invitations'
                    })
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    },

    /**
     * Subscribe to activity log
     */
    subscribeToActivityLog(
        accountId: string,
        callback: (payload: RealtimePayload) => void
    ): () => void {
        const channel = supabase
            .channel(`activity:${accountId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'activity_log',
                    filter: `account_id=eq.${accountId}`
                },
                (payload) => {
                    callback({
                        eventType: 'INSERT',
                        new: payload.new,
                        old: payload.old,
                        table: 'activity_log'
                    })
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    },

    /**
     * Generic subscription to any table
     */
    subscribe(
        channelName: string,
        table: string,
        filter: string | null,
        callback: (payload: RealtimePayload) => void
    ): () => void {
        const baseConfig: any = {
            event: '*',
            schema: 'public',
            table
        }

        if (filter) {
            baseConfig.filter = filter
        }

        const channel = supabase
            .channel(channelName)
            .on('postgres_changes', baseConfig, (payload) => {
                callback({
                    eventType: payload.eventType as RealtimeEvent,
                    new: payload.new,
                    old: payload.old,
                    table
                })
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    },

    /**
     * Suscripción global de grado bancario a todas las entidades financieras del usuario
     */
    subscribeToGlobalFinancialChanges(
        userId: string,
        callback: (payload: RealtimePayload) => void
    ): () => void {
        const tables = [
            'transactions',
            'accounts',
            'debts',
            'debt_payments',
            'budgets',
            'goals',
            'goal_logs',
            'subscriptions',
            'categories',
            'shopping_lists',
            'shopping_items',
            'events',
            'reminders',
            'account_snapshots',
            'account_members',
            'invitations',
            'profiles',
            'announcements'
        ]

        let channel = supabase.channel(`global_finance_sync:${userId}`)

        tables.forEach((table) => {
            channel = channel.on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table
                },
                (payload) => {
                    callback({
                        eventType: payload.eventType as RealtimeEvent,
                        new: payload.new,
                        old: payload.old,
                        table
                    })
                }
            )
        })

        channel.subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    },

    /**
     * Get all active channels
     */
    getChannels(): RealtimeChannel[] {
        return supabase.getChannels()
    },

    /**
     * Remove all channels
     */
    removeAllChannels(): void {
        const channels = this.getChannels()
        channels.forEach(channel => {
            supabase.removeChannel(channel)
        })
    }
}
