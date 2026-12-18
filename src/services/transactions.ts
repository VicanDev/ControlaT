// ------------------------------------------------------------------
// Servicio de Transacciones (Transactions)
// ------------------------------------------------------------------
// Maneja la creación, lectura y borrado de los ingresos y gastos diarios.
// ------------------------------------------------------------------

import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import { reviewService } from './review'
import type { Transaction, Category } from '../types'
import { validateTransaction } from '../schemas'
import { format } from 'date-fns'
import { withRetry } from '../utils/supabaseRetry'
import { isDefaultCategoryName, DEFAULT_CATEGORY_NAME_ERROR, deduplicateAndStandardizeCategories, STANDARD_DEFAULT_CATEGORIES } from '../constants/defaultCategories'
import { recordUserActivity } from './userActivity'
import { googleSheetsOAuthService } from './googleSheetsOAuth'

export const transactionService = {
    /**
     * Obtiene transacciones ordenadas por fecha.
     * @param limit - Número máximo de transacciones (default: 100, 0 = sin límite)
     */
    async getTransactions(limit: number = 100, userId?: string, world: 'personal' | 'joint' = 'personal'): Promise<Transaction[]> {
        try {
            // ⚡ getSession() reads from memory — no network call
            const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
            if (!uid) throw new Error('No authenticated user')

            let query = supabase
                .from('transactions')
                .select('*, category:categories(*), account:accounts(*)')
                .is('mirror_of', null)
                .order('date', { ascending: false })
                .order('created_at', { ascending: false })

            if (world === 'personal') {
                // Mundo personal estricto: solo movimientos propios personales.
                query = query.eq('world', 'personal').eq('user_id', uid)
            } else if (world === 'joint') {
                // VISIÓN TOTAL: En modo mancomunado, mostramos TODO lo de la familia
                // para garantizar paridad total entre Web y Móvil.
                const familyIds = await accountMembersService.getAccountFamilyIds(uid)
                query = query.in('user_id', familyIds)
            } else {
                // Modo Híbrido (world undefined): 
                // Mis Transacciones (Personales + Joint) + Transacciones Joint del Socio.
                const familyIds = await accountMembersService.getAccountFamilyIds(uid)
                const filter = `and(or(world.eq.personal,world.eq.joint),user_id.eq.${uid}),and(world.eq.joint,user_id.in.(${familyIds.join(',')}))`
                query = query.or(filter)
            }

            if (limit > 0) {
                query = query.limit(limit)
            }

            const { data, error } = await query

            if (error) throw error
            
            // CAPA 3: Deduplicación estricta en memoria por ID
            const uniqueMap = new Map<string, Transaction>()
            for (const item of (data || [])) {
                if (item?.id && !uniqueMap.has(item.id)) {
                    uniqueMap.set(item.id, item as Transaction)
                }
            }
            return Array.from(uniqueMap.values())
        } catch (error) {
            console.error('Error al obtener transacciones:', error)
            throw error
        }
    },

    /**
     * P4 Retención: fecha (YYYY-MM-DD) de la última transacción del usuario.
     */
    async getLastTransactionDate(userId: string): Promise<string | null> {
        try {
            const { data, error } = await supabase
                .from('transactions')
                .select('date')
                .eq('user_id', userId)
                .is('mirror_of', null)
                .order('date', { ascending: false })
                .limit(1)
                .maybeSingle()
            if (error) throw error
            return data?.date ?? null
        } catch (error) {
            console.warn('Error al obtener última fecha de transacción:', error)
            return null
        }
    },

    /**
     * Obtiene transacciones de una cuenta específica.
     */
    async getTransactionsByAccount(accountId: string, limit: number = 50): Promise<Transaction[]> {
        let query = supabase
            .from('transactions')
            .select(`
                id, created_at, description, amount, date, type, currency, exchange_rate,
                category_id, user_id, account_id,
                document_type, document_number, ruc, is_declared,
                fiscal_social_reason, fiscal_emission_date,
                category:categories(id, name, icon, color),
                account:accounts(id, name, type, currency)
            `)
            .eq('account_id', accountId)
            .is('mirror_of', null)
            .order('date', { ascending: false })
            .order('created_at', { ascending: false })

        if (limit > 0) {
            query = query.limit(limit)
        }

        const { data, error } = await query

        if (error) throw error
        
        // CAPA 3: Deduplicación estricta en memoria por ID
        const uniqueMap = new Map<string, Transaction>()
        for (const item of (data || [])) {
            if (item?.id && !uniqueMap.has(item.id)) {
                uniqueMap.set(item.id, item as unknown as Transaction)
            }
        }
        return Array.from(uniqueMap.values())
    },

    /**
     * Obtiene transacciones de un mes específico.
     */
    async getTransactionsByMonth(date: Date, world: 'personal' | 'joint' = 'personal'): Promise<Transaction[]> {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No authenticated user')

        // Get family group IDs (Unified View) to match dashboard behavior
        const familyIds = await accountMembersService.getAccountFamilyIds(user.id)

        // Rango del mes en YYYY-MM-DD local (evita desplazamiento UTC en zonas negativas)
        const start = format(new Date(date.getFullYear(), date.getMonth(), 1), 'yyyy-MM-dd')
        const end = format(new Date(date.getFullYear(), date.getMonth() + 1, 0), 'yyyy-MM-dd')

        let query = supabase
            .from('transactions')
            .select(`
                id, created_at, description, amount, date, type, currency, exchange_rate,
                category_id, user_id, account_id,
                document_type, document_number, ruc, is_declared,
                fiscal_social_reason, fiscal_emission_date,
                category:categories(id, name, icon, color),
                account:accounts(id, name, type, currency),
                world
            `)
            .gte('date', start)
            .lte('date', end)
            .is('mirror_of', null)
            .order('date', { ascending: false })
            .order('created_at', { ascending: false })

        if (world === 'personal') {
            query = query.eq('world', 'personal').eq('user_id', user.id)
        } else if (world === 'joint') {
            // VISIÓN TOTAL: En modo mancomunado, mostramos TODO lo de la familia
            // para garantizar paridad total entre Web y Móvil.
            query = query.in('user_id', familyIds)
        } else {
            // Híbrido
            const filter = `and(or(world.eq.personal,world.eq.joint),user_id.eq.${user.id}),and(world.eq.joint,user_id.in.(${familyIds.join(',')}))`
            query = query.or(filter)
        }

        const { data, error } = await query

        if (error) throw error
        
        // CAPA 3: Deduplicación estricta en memoria por ID
        const uniqueMap = new Map<string, Transaction>()
        for (const item of (data || [])) {
            if (item?.id && !uniqueMap.has(item.id)) {
                uniqueMap.set(item.id, item as unknown as Transaction)
            }
        }
        return Array.from(uniqueMap.values())
    },

    /**
     * Obtiene transacciones en un rango de fechas personalizado.
     */
    async getTransactionsByDateRange(startDate: Date, endDate: Date, world: 'personal' | 'joint' = 'personal'): Promise<Transaction[]> {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No authenticated user')

        const familyIds = await accountMembersService.getAccountFamilyIds(user.id)

        // Rango inclusivo en YYYY-MM-DD local (evita desplazamiento UTC)
        const start = format(startDate, 'yyyy-MM-dd')
        const end = format(endDate, 'yyyy-MM-dd')

        let query = supabase
            .from('transactions')
            .select(`
                id, created_at, description, amount, date, type, currency, exchange_rate,
                category_id, user_id, account_id,
                document_type, document_number, ruc, is_declared,
                fiscal_social_reason, fiscal_emission_date,
                category:categories(id, name, icon, color),
                account:accounts(id, name, type, currency),
                world
            `)
            .gte('date', start)
            .lte('date', end)
            .is('mirror_of', null)
            .order('date', { ascending: false })
            .order('created_at', { ascending: false })

        if (world === 'personal') {
            query = query.eq('world', 'personal').eq('user_id', user.id)
        } else if (world === 'joint') {
            // VISIÓN TOTAL en rango de fechas
            query = query.in('user_id', familyIds)
        } else {
            // Híbrido
            const filter = `and(or(world.eq.personal,world.eq.joint),user_id.eq.${user.id}),and(world.eq.joint,user_id.in.(${familyIds.join(',')}))`
            query = query.or(filter)
        }

        const { data, error } = await query
        if (error) throw error
        
        // CAPA 3: Deduplicación estricta en memoria por ID
        const uniqueMap = new Map<string, Transaction>()
        for (const item of (data || [])) {
            if (item?.id && !uniqueMap.has(item.id)) {
                uniqueMap.set(item.id, item as unknown as Transaction)
            }
        }
        return Array.from(uniqueMap.values())
    },

    /**
     * Agrega una nueva transacción.
     */
    async addTransaction(transaction: Partial<Pick<Transaction, 'id'>> & Omit<Transaction, 'id' | 'created_at' | 'category'>) {
        try {
            // OWASP A03: Validate input before inserting
            const validation = validateTransaction(transaction)
            if (!validation.success) {
                const error = validation.error.issues[0]
                throw new Error(`Validación fallida: ${error.message}`)
            }

            // SAFE FALLBACK:
            // If the database schema is old (missing 'currency' column), inserting these fields will crash.
            // If the values are defaults, we can remove them to allow insertion into the old schema.
            const payload: any = { ...validation.data }
            if (payload.currency === 'PEN') delete payload.currency
            if (payload.exchange_rate === 1) delete payload.exchange_rate
            if (payload.installment_count === 1) delete payload.installment_count

            // Disable withRetry for inserts! Inserts are not idempotent.
            // If the connection drops but the server receives it, a retry will create a duplicate.
            const { data: d, error } = await supabase.from('transactions').insert(payload).select().single()
            if (error) throw error
            const data = d as Transaction

            // Trigger in-app review if milestone reached
            if (data?.user_id) {
                reviewService.triggerReviewIfNecessary(data.user_id)
                recordUserActivity(data.user_id).catch(() => {})
                // Sincronización en segundo plano con Google Sheets si el usuario lo tiene conectado
                googleSheetsOAuthService.syncNow().catch(() => {})
            }

            return data
        } catch (error) {
            console.error('Error al crear transacción:', error)
            throw error
        }
    },

    /**
     * Crea múltiples transacciones (Batch Insert).
     * C7: Si el batch falla y hay >2 ítems, intenta uno por uno y guarda el resto.
     * Lanza PartialBulkError con .success y .failed cuando hay fallos parciales.
     */
    async bulkCreateTransactions(transactions: Partial<Transaction>[]) {
        const payloads = transactions.map((t, i) => {
            const p = { ...t } as Record<string, unknown>
            if ('category' in p) delete p.category
            if (p.currency === 'PEN') delete p.currency
            if (p.exchange_rate === 1) delete p.exchange_rate

            if (!p.description || !p.amount || !p.date || !p.type || !p.user_id) {
                throw new Error(`Transacción ${i + 1}: faltan campos requeridos (descripción, monto, fecha, tipo, usuario)`)
            }
            return p
        })

        try {
            // Disable withRetry for inserts! Inserts are not idempotent.
            const { data: d, error } = await supabase.from('transactions').insert(payloads as any).select()
            if (error) throw error
            const data = d as Transaction[]

            if (data.length > 0 && data[0].user_id) {
                reviewService.triggerReviewIfNecessary(data[0].user_id)
                recordUserActivity(data[0].user_id).catch(() => {})
                googleSheetsOAuthService.syncNow().catch(() => {})
            }
            return data
        } catch (bulkError) {
            // C7: Para lotes grandes, intentar uno por uno y guardar el resto
            if (payloads.length <= 2) throw bulkError // Transfer: all-or-nothing

            const success: Transaction[] = []
            const failed: { index: number; error: Error }[] = []

            for (let i = 0; i < payloads.length; i++) {
                try {
                    const created = await this.addTransaction(payloads[i] as any)
                    success.push(created)
                } catch (e) {
                    failed.push({ index: i, error: e instanceof Error ? e : new Error(String(e)) })
                }
            }

            if (success.length > 0 && success[0].user_id) {
                reviewService.triggerReviewIfNecessary(success[0].user_id)
            }

            const err = new Error(
                `Guardadas ${success.length} de ${payloads.length} transacciones; ${failed.length} fallaron`
            ) as Error & { success: Transaction[]; failed: { index: number; error: Error }[] }
            err.success = success
            err.failed = failed
            throw err
        }
    },

    /**
     * Categorías por defecto con slugs técnicos (para nuevos usuarios).
     */
    async ensureDefaultCategories(userId: string): Promise<void> {
        for (const cat of STANDARD_DEFAULT_CATEGORIES) {
            const { error } = await supabase.from('categories').insert({
                ...cat,
                user_id: userId,
            })
            if (error && error.code !== '23505') {
                console.warn('ensureDefaultCategories:', error)
            }
        }
    },

    /**
     * Obtiene todas las categorías disponibles.
     * Si el usuario no tiene categorías, crea las por defecto con slugs.
     */
    async getCategories(userId?: string): Promise<Category[]> {
        try {
            const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
            if (!uid) throw new Error('No authenticated user')

            const familyIds = await accountMembersService.getAccountFamilyIds(uid)
            const privacyFilter = `user_id.in.(${familyIds.join(',')}),user_id.is.null`

            const { data, error } = await supabase
                .from('categories')
                .select('*')
                .or(privacyFilter)
                .order('name')

            if (error) throw error

            const categories = (data as Category[]) ?? []
            if (categories.length === 0 && uid) {
                await this.ensureDefaultCategories(uid)
                const { data: retry } = await supabase
                    .from('categories')
                    .select('*')
                    .or(privacyFilter)
                    .order('name')
                return deduplicateAndStandardizeCategories((retry as Category[]) ?? [], uid)
            }
            return deduplicateAndStandardizeCategories(categories, uid)
        } catch (error) {
            console.error('Error al obtener categorías:', error)
            throw error
        }
    },

    /**
     * Busca una categoría por slug (entre las del usuario y familia).
     * Retorna null si no hay categoría con ese slug.
     */
    async getCategoryBySlug(slug: string, userId?: string): Promise<Category | null> {
        try {
            const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
            if (!uid) return null

            // 🔐 Privacidad: Solo categorías del usuario o globales (null)
            const privacyFilter = `user_id.eq.${uid},user_id.is.null`

            const { data, error } = await supabase
                .from('categories')
                .select('*')
                .or(privacyFilter)
                .eq('slug', slug)
                .eq('type', 'expense')
                .limit(1)
                .maybeSingle()

            if (error) throw error
            return data as Category | null
        } catch (error) {
            console.error('Error al buscar categoría por slug:', error)
            return null
        }
    },

    /**
     * Crea una nueva categoría personalizada para el usuario.
     * No permite nombres iguales a las categorías predeterminadas.
     */
    async createCategory(category: {
        name: string
        type: 'income' | 'expense'
        icon: string
        user_id: string
        slug?: string | null
        color?: string
    }) {
        if (isDefaultCategoryName(category.name)) {
            throw new Error(DEFAULT_CATEGORY_NAME_ERROR)
        }
        try {
            const { data, error } = await supabase
                .from('categories')
                .insert(category)
                .select()
                .single()

            if (error) throw error
            return data as Category
        } catch (error) {
            if (error instanceof Error && error.message === DEFAULT_CATEGORY_NAME_ERROR) throw error
            console.error('Error al crear categoría:', error)
            throw error
        }
    },

    /**
     * Elimina una categoría personalizada.
     */
    async deleteCategory(id: string) {
        try {
            const { error } = await supabase
                .from('categories')
                .delete()
                .eq('id', id)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error al eliminar categoría:', error)
            throw error
        }
    },

    /**
     * Actualiza una categoría personalizada (nombre, icono, color).
     * Solo el dueño puede actualizar. No permite nombres de categorías predeterminadas.
     */
    async updateCategory(id: string, updates: { name?: string; icon?: string; color?: string }) {
        if (updates.name != null && isDefaultCategoryName(updates.name)) {
            throw new Error(DEFAULT_CATEGORY_NAME_ERROR)
        }
        try {
            const { data, error } = await supabase
                .from('categories')
                .update(updates)
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as Category
        } catch (error) {
            if (error instanceof Error && error.message === DEFAULT_CATEGORY_NAME_ERROR) throw error
            console.error('Error al actualizar categoría:', error)
            throw error
        }
    },

    /**
     * Actualiza una transacción existente.
     */
    async updateTransaction(id: string, updates: Partial<Transaction>) {
        try {
            // Remove protected fields and undefined values to prevent Supabase payload errors
            const payload = { ...updates }
            delete (payload as any).id
            delete (payload as any).created_at
            delete (payload as any).user_id // Should not change owner

            // Strip out any undefined properties from the payload
            Object.keys(payload).forEach(key => {
                if ((payload as any)[key] === undefined) {
                    delete (payload as any)[key]
                }
            })

            const { data, error } = await supabase
                .from('transactions')
                .update(payload)
                .eq('id', id)
                .select()

            if (error) throw error
            googleSheetsOAuthService.syncNow().catch(() => {})
            return (data && data.length > 0 ? data[0] : null) as Transaction
        } catch (error) {
            console.error('Error al actualizar transacción:', error)
            throw error
        }
    },

    /**
     * Elimina una transacción.
     */
    async deleteTransaction(id: string) {
        try {
            await withRetry(async () => {
                const { error } = await supabase.from('transactions').delete().eq('id', id)
                if (error) throw error
            })
            googleSheetsOAuthService.syncNow().catch(() => {})
            return true
        } catch (error) {
            console.error('Error al eliminar transacción:', error)
            throw error
        }
    },

    /**
     * Elimina múltiples transacciones.
     */
    async bulkDeleteTransactions(ids: string[]) {
        try {
            await withRetry(async () => {
                const { error } = await supabase.from('transactions').delete().in('id', ids)
                if (error) throw error
            })
            googleSheetsOAuthService.syncNow().catch(() => {})
            return true
        } catch (error) {
            console.error('Error al eliminar transacciones:', error)
            throw error
        }
    },

    /**
     * Actualiza la categoría de múltiples transacciones.
     */
    async bulkUpdateCategory(ids: string[], categoryId: string) {
        try {
            const { error } = await supabase
                .from('transactions')
                .update({ category_id: categoryId })
                .in('id', ids)

            if (error) throw error
            googleSheetsOAuthService.syncNow().catch(() => {})
            return true
        } catch (error) {
            console.error('Error al actualizar categorías:', error)
            throw error
        }
    },

    /**
     * Marca múltiples transacciones como declaradas (SUNAT).
     */
    async markAsDeclared(ids: string[]) {
        try {
            const { error } = await supabase
                .from('transactions')
                .update({ is_declared: true })
                .in('id', ids)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error al declarar transacciones:', error)
            throw error
        }
    },

    /**
     * Obtiene los RUCs utilizados recientemente por el usuario.
     */
    async getRecentRucs(): Promise<string[]> {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return []

        const { data, error } = await supabase
            .from('transactions')
            .select('ruc')
            .eq('user_id', user.id)
            .not('ruc', 'is', null)
            .neq('ruc', '')
            .order('created_at', { ascending: false })
            .limit(20)

        if (error) throw error

        // Return unique RUCs
        const rucs = data.map(d => d.ruc)
        return Array.from(new Set(rucs)).slice(0, 5)
    },

    /**
     * Crear Transferencia entre cuentas (Gasto + Ingreso)
     */
    async createTransfer(transfer: {
        fromAccountId: string
        toAccountId: string
        amount: number
        description: string
        date: string
        currency: import('../types').CurrencyCode
        exchangeRate?: number
        categoryId?: string
    }) {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const baseTx = {
                user_id: user.id,
                amount: transfer.amount,
                description: transfer.description,
                date: transfer.date,
                currency: transfer.currency,
                exchange_rate: transfer.exchangeRate || 1,
                category_id: transfer.categoryId
            }

            return await this.bulkCreateTransactions([
                { ...baseTx, account_id: transfer.fromAccountId, type: 'expense' },
                { ...baseTx, account_id: transfer.toAccountId, type: 'income' }
            ])
        } catch (error) {
            console.error('Error creating transfer:', error)
            throw error
        }
    },

    /**
     * Promociona todas las transacciones personales al mundo mancomunado.
     * Útil al vincularse por primera vez para no perder historial.
     */
    async promotePersonalToJoint(userId: string) {
        const { error } = await supabase
            .from('transactions')
            .update({ world: 'joint' })
            .eq('user_id', userId)
            .eq('world', 'personal')
        if (error) throw error
    }
}
