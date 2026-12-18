// ─────────────────────────────────────────────────────────────────────────────
// Offline Queue Service
// ─────────────────────────────────────────────────────────────────────────────
// Stores transactions captured offline (without a Supabase session) into
// IndexedDB. The data survives app restarts, system cache clears and even the
// Android "Clear Cache" button — only "Clear App Data" or an intentional
// uninstall can erase it.
//
// Structure of each entry:
//   OfflineTransaction = a pending Transaction payload + queue metadata
//
// "Needs review" transactions:
//   - Those with document_type = 'boleta' | 'factura' (user may want to verify RUC/fields)
//   - Those with missing account_id (no cached account available at capture time)
// ─────────────────────────────────────────────────────────────────────────────

import type { CurrencyCode, TransactionType } from '../types'

// ── Types ────────────────────────────────────────────────────────────────────

export interface OfflineTransaction {
    // Local queue metadata
    offline_id: string            // UUID generated locally
    captured_at: string           // ISO timestamp of capture (preserved even after sync)
    needs_review: boolean         // true if account missing or boleta/factura

    // Core transaction fields
    amount: number
    description: string
    type: TransactionType
    date: string                  // ISO YYYY-MM-DD (date of the transaction)
    currency: CurrencyCode

    // Optional enrichment (may be absent in quick capture)
    category_id?: string | null
    account_id?: string | null

    // Tax / comprobante fields (boleta/factura)
    document_type?: 'boleta' | 'factura' | 'recibo' | 'none'
    document_number?: string
    ruc?: string
    fiscal_social_reason?: string
}

export interface CachedAccount {
    id: string
    name: string
    type: string
    currency: CurrencyCode
    icon?: string
    color?: string
}

export interface CachedCategory {
    id: string
    name: string
    type: TransactionType
    icon: string
    color: string
}

// ── IndexedDB bootstrap ───────────────────────────────────────────────────────

const DB_NAME = 'controlat_offline'
const DB_VERSION = 1
const STORE_TX = 'offline_transactions'
const STORE_ACC = 'cached_accounts'
const STORE_CAT = 'cached_categories'

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION)

        req.onupgradeneeded = (e) => {
            const db = (e.target as IDBOpenDBRequest).result
            if (!db.objectStoreNames.contains(STORE_TX)) {
                db.createObjectStore(STORE_TX, { keyPath: 'offline_id' })
            }
            if (!db.objectStoreNames.contains(STORE_ACC)) {
                db.createObjectStore(STORE_ACC, { keyPath: 'id' })
            }
            if (!db.objectStoreNames.contains(STORE_CAT)) {
                db.createObjectStore(STORE_CAT, { keyPath: 'id' })
            }
        }

        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    })
}

// ── Generic helpers ───────────────────────────────────────────────────────────

async function getAll<T>(storeName: string): Promise<T[]> {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly')
        const req = tx.objectStore(storeName).getAll()
        req.onsuccess = () => resolve(req.result as T[])
        req.onerror = () => reject(req.error)
    })
}

async function put(storeName: string, value: unknown): Promise<void> {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        const req = tx.objectStore(storeName).put(value)
        req.onsuccess = () => resolve()
        req.onerror = () => reject(req.error)
    })
}

async function deleteRecord(storeName: string, key: string): Promise<void> {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        const req = tx.objectStore(storeName).delete(key)
        req.onsuccess = () => resolve()
        req.onerror = () => reject(req.error)
    })
}

async function clearStore(storeName: string): Promise<void> {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        const req = tx.objectStore(storeName).clear()
        req.onsuccess = () => resolve()
        req.onerror = () => reject(req.error)
    })
}

// ── Unique ID generator (no uuid dependency) ──────────────────────────────────

function newId(): string {
    return `offline_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// ── Public API ────────────────────────────────────────────────────────────────

export const offlineQueue = {
    // ── Offline Transactions ───────────────────────────────────────────────

    /**
     * Save a new offline transaction to the queue.
     * Automatically sets needs_review = true if:
     *   - account_id is missing (no cached account), OR
     *   - document_type is 'boleta' or 'factura'
     */
    async enqueue(data: Omit<OfflineTransaction, 'offline_id' | 'captured_at' | 'needs_review'>): Promise<OfflineTransaction> {
        const needs_review =
            !data.account_id ||
            data.document_type === 'boleta' ||
            data.document_type === 'factura'

        const entry: OfflineTransaction = {
            ...data,
            offline_id: newId(),
            captured_at: new Date().toISOString(),
            needs_review,
        }
        await put(STORE_TX, entry)
        return entry
    },

    /** Get all pending offline transactions */
    async getAll(): Promise<OfflineTransaction[]> {
        const all = await getAll<OfflineTransaction>(STORE_TX)
        // Sort oldest-first so sync is chronological
        return all.sort((a, b) => a.captured_at.localeCompare(b.captured_at))
    },

    /** Get only the "ready to auto-sync" entries (no review needed) */
    async getAutoSyncable(): Promise<OfflineTransaction[]> {
        const all = await offlineQueue.getAll()
        return all.filter(t => !t.needs_review)
    },

    /** Get entries that require user review before sync */
    async getNeedsReview(): Promise<OfflineTransaction[]> {
        const all = await offlineQueue.getAll()
        return all.filter(t => t.needs_review)
    },

    /** Update an offline transaction (e.g. user fills in missing fields).
     * @param forceNeedsReview - Si true, marca para revisión manual (ej. cuando falla el sync) */
    async update(updated: OfflineTransaction, forceNeedsReview?: boolean): Promise<void> {
        const needs_review = forceNeedsReview ?? (
            !updated.account_id ||
            updated.document_type === 'boleta' ||
            updated.document_type === 'factura'
        )
        await put(STORE_TX, { ...updated, needs_review })
    },

    /** Remove a single entry from the queue (after successful sync) */
    async remove(offline_id: string): Promise<void> {
        await deleteRecord(STORE_TX, offline_id)
    },

    /** Remove all entries (after full sync) */
    async clear(): Promise<void> {
        await clearStore(STORE_TX)
    },

    /** Total count of pending entries */
    async count(): Promise<number> {
        const all = await offlineQueue.getAll()
        return all.length
    },

    // ── Cached Accounts ────────────────────────────────────────────────────

    /** Persist user's accounts locally for offline use */
    async cacheAccounts(accounts: CachedAccount[]): Promise<void> {
        await clearStore(STORE_ACC)
        await Promise.all(accounts.map(a => put(STORE_ACC, a)))
    },

    /** Read cached accounts (available offline) */
    async getCachedAccounts(): Promise<CachedAccount[]> {
        return getAll<CachedAccount>(STORE_ACC)
    },

    // ── Cached Categories ──────────────────────────────────────────────────

    /** Persist user's categories locally for offline use */
    async cacheCategories(categories: CachedCategory[]): Promise<void> {
        await clearStore(STORE_CAT)
        await Promise.all(categories.map(c => put(STORE_CAT, c)))
    },

    /** Read cached categories (available offline) */
    async getCachedCategories(): Promise<CachedCategory[]> {
        return getAll<CachedCategory>(STORE_CAT)
    },
}
