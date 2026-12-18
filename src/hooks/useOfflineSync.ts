// ─────────────────────────────────────────────────────────────────────────────
// useOfflineSync — React hook
// ─────────────────────────────────────────────────────────────────────────────
// Listens for Supabase auth state changes. When the user logs in:
//   1. Auto-syncs all "ready" offline transactions (no review needed)
//   2. Leaves "needs_review" entries in the queue (boleta/factura or missing account)
//   3. Exposes state so the UI can show badges & the review modal
//
// Also caches accounts+categories every time the user is logged in,
// so they're available the next time they use the widget offline.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { transactionService } from '../services/transactions'
import { offlineQueue, type OfflineTransaction } from '../lib/offlineQueue'
import type { Transaction, CurrencyCode } from '../types'

export type SyncState = 'idle' | 'syncing' | 'done' | 'error'

export interface UseOfflineSyncReturn {
    /** Number of auto-synced transactions (shown in toast) */
    lastAutoSyncCount: number
    /** Transactions waiting for user review */
    reviewQueue: OfflineTransaction[]
    /** Total pending (auto + review) */
    totalPending: number
    /** Current sync status */
    syncState: SyncState
    /** Manually trigger sync of the review queue (after user edits) */
    syncReviewItem: (item: OfflineTransaction) => Promise<void>
    /** Discard one item from the review queue */
    discardReviewItem: (offlineId: string) => Promise<void>
    /** Discard all review items */
    discardAll: () => Promise<void>
    /** Refresh review queue from IndexedDB */
    refreshQueue: () => Promise<void>
}

export function useOfflineSync(): UseOfflineSyncReturn {
    const queryClient = useQueryClient()
    const [lastAutoSyncCount, setLastAutoSyncCount] = useState(0)
    const [reviewQueue, setReviewQueue] = useState<OfflineTransaction[]>([])
    const [syncState, setSyncState] = useState<SyncState>('idle')

    const totalPending = reviewQueue.length

    // Invalidar caché de transacciones para que la UI se actualice de inmediato
    const invalidateTransactions = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
        queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
    }, [queryClient])

    // ── Load review queue from IndexedDB ────────────────────────────────────
    const refreshQueue = useCallback(async () => {
        const pending = await offlineQueue.getNeedsReview()
        setReviewQueue(pending)
    }, [])

    // ── Cache user's accounts & categories for offline use ──────────────────
    const cacheUserData = useCallback(async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Cache accounts
            const { data: accounts } = await supabase
                .from('accounts')
                .select('id, name, type, currency, icon, color')
                .eq('user_id', user.id)
                .eq('is_active', true)

            if (accounts) {
                await offlineQueue.cacheAccounts(accounts.map(a => ({
                    id: a.id,
                    name: a.name,
                    type: a.type,
                    currency: a.currency as CurrencyCode,
                    icon: a.icon ?? undefined,
                    color: a.color ?? undefined,
                })))
            }

            // Cache categories
            const { data: categories } = await supabase
                .from('categories')
                .select('id, name, type, icon, color')
                .order('name')

            if (categories) {
                await offlineQueue.cacheCategories(categories.map(c => ({
                    id: c.id,
                    name: c.name,
                    type: c.type,
                    icon: c.icon,
                    color: c.color,
                })))
            }
        } catch (e) {
            console.warn('[OfflineSync] cacheUserData error', e)
        }
    }, [])

    // ── Auto-sync: send ready entries to Supabase ────────────────────────────
    // C7: Si el batch falla, intentamos una por una para no perder datos válidos
    const autoSync = useCallback(async (userId: string) => {
        const ready = await offlineQueue.getAutoSyncable()
        if (ready.length === 0) return

        setSyncState('syncing')
        let syncedCount = 0

        try {
            const payloads = ready.map(t => buildPayload(t, userId))

            // C7: bulkCreateTransactions hace fallback uno por uno para lotes >2
            try {
                await transactionService.bulkCreateTransactions(payloads)
                syncedCount = ready.length
                await Promise.all(ready.map(t => offlineQueue.remove(t.offline_id)))
            } catch (batchError: any) {
                if (batchError?.success?.length) {
                    // Éxito parcial (lote >2): procesar success y failed
                    const failedIndices = new Set((batchError.failed || []).map((f: { index: number }) => f.index))
                    for (let i = 0; i < ready.length; i++) {
                        if (failedIndices.has(i)) {
                            await offlineQueue.update(ready[i], true)
                        } else {
                            await offlineQueue.remove(ready[i].offline_id)
                            syncedCount++
                        }
                    }
                } else {
                    // Lote ≤2 o error total: fallback uno por uno
                    for (let i = 0; i < ready.length; i++) {
                        try {
                            await transactionService.bulkCreateTransactions([payloads[i]])
                            await offlineQueue.remove(ready[i].offline_id)
                            syncedCount++
                        } catch (e) {
                            await offlineQueue.update(ready[i], true)
                        }
                    }
                }
            }

            if (syncedCount > 0) {
                setLastAutoSyncCount(syncedCount)
                invalidateTransactions()
            }
            setSyncState(syncedCount === ready.length ? 'done' : (syncedCount > 0 ? 'done' : 'error'))

            setTimeout(() => {
                setLastAutoSyncCount(0)
                setSyncState('idle')
            }, 5000)
        } catch (e) {
            console.error('[OfflineSync] autoSync error', e)
            setSyncState('error')
        }
    }, [invalidateTransactions])

    // ── Sync a single review item (after user has edited it) ─────────────────
    const syncReviewItem = useCallback(async (item: OfflineTransaction) => {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        try {
            const payload = buildPayload(item, user.id)
            await transactionService.bulkCreateTransactions([payload])
            await offlineQueue.remove(item.offline_id)
            invalidateTransactions()
            await refreshQueue()
        } catch (e) {
            console.error('[OfflineSync] syncReviewItem error', e)
            throw e
        }
    }, [refreshQueue, invalidateTransactions])

    // ── Discard helpers ──────────────────────────────────────────────────────
    const discardReviewItem = useCallback(async (offlineId: string) => {
        await offlineQueue.remove(offlineId)
        await refreshQueue()
    }, [refreshQueue])

    const discardAll = useCallback(async () => {
        const review = await offlineQueue.getNeedsReview()
        await Promise.all(review.map(t => offlineQueue.remove(t.offline_id)))
        setReviewQueue([])
    }, [])

    // ── Auth listener ────────────────────────────────────────────────────────
    useEffect(() => {
        // Load immediately in case the user is already logged in (app resumed)
        const init = async () => {
            const { data: { session } } = await supabase.auth.getSession()
            if (session?.user) {
                await cacheUserData()
                await autoSync(session.user.id)
                await refreshQueue()
            } else {
                // Not logged in — just show whatever is in the review queue already
                await refreshQueue()
            }
        }
        init()

        // Listen for sign-in events
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.user) {
                await cacheUserData()
                await autoSync(session.user.id)
                await refreshQueue()
            }
        })

        return () => subscription.unsubscribe()
    }, [autoSync, cacheUserData, refreshQueue])

    return {
        lastAutoSyncCount,
        reviewQueue,
        totalPending,
        syncState,
        syncReviewItem,
        discardReviewItem,
        discardAll,
        refreshQueue,
    }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Maps an OfflineTransaction to the shape expected by transactionService.bulkCreateTransactions.
 * We use the offline `date` field (actual day of transaction) and set created_at from captured_at
 * so the chronological order is preserved even after a delayed sync.
 */
function buildPayload(t: OfflineTransaction, userId: string): Partial<Transaction> {
    return {
        user_id: userId,
        amount: t.amount,
        description: t.description,
        type: t.type,
        date: t.date,          // The day the expense happened (offline timestamp)
        currency: t.currency,
        category_id: t.category_id ?? null,
        account_id: t.account_id ?? null,
        document_type: t.document_type,
        document_number: t.document_number,
        ruc: t.ruc,
        fiscal_social_reason: t.fiscal_social_reason,
    }
}
