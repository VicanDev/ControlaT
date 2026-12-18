
import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import type { Account } from '../types'
import { withRetry } from '../utils/supabaseRetry'

export const accountService = {
    /**
     * Get all active accounts for the user (and family if applicable).
     * DYNAMIC: Always uses familyIds from the live relationship in Supabase.
     * If the user has no partner linked, familyIds = [uid]. If linked, familyIds = [uid, partnerId].
     * The `world` param is kept for backwards compatibility but no longer gates the DB query.
     */
    async getAccounts(userId?: string, _world?: string): Promise<Account[]> {
        // ⚡ Use getSession() (reads local memory cache) instead of getUser() (makes HTTP call)
        const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
        if (!uid) throw new Error('No authenticated user')

        // Dynamic family detection: returns [uid] when solo, [uid, partnerId] when linked
        const familyIds = await accountMembersService.getAccountFamilyIds(uid)

        const { data, error } = await supabase
            .from('accounts')
            .select('*')
            .eq('is_active', true)
            .in('user_id', familyIds)
            .order('created_at', { ascending: true })

        if (error) throw error
        return data as Account[]
    },

    /**
     * Get archived (inactive) accounts for the user (and family if applicable).
     * DYNAMIC: Same family-aware logic as getAccounts — no legacy world switch.
     */
    async getArchivedAccounts(userId?: string, _world?: string): Promise<Account[]> {
        const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
        if (!uid) throw new Error('No authenticated user')

        // Dynamic family detection: returns [uid] when solo, [uid, partnerId] when linked
        const familyIds = await accountMembersService.getAccountFamilyIds(uid)

        const { data, error } = await supabase
            .from('accounts')
            .select('*')
            .eq('is_active', false)
            .in('user_id', familyIds)
            .order('created_at', { ascending: true })

        if (error) throw error
        return data as Account[]
    },

    /**
     * Create a new account
     */
    async createAccount(account: Omit<Account, 'id' | 'created_at' | 'balance'> & { balance?: number }) {
        // ⚡ getSession() reads from local cache — no network call
        const { data: { session } } = await supabase.auth.getSession()
        const user = session?.user
        if (!user) throw new Error('No authenticated user')

        const { data, error } = await withRetry(async () => {
            const r = await supabase.from('accounts').insert({
                ...account,
                user_id: user.id,
                initial_balance: account.initial_balance || 0,
                balance: account.initial_balance || 0,
                world: account.world || 'personal'
            }).select().single()
            if (r.error) throw r.error
            return r
        })

        if (error) throw error
        return data as Account
    },

    /**
     * Update an account
     */
    async updateAccount(id: string, updates: Partial<Account>) {
        const data = await withRetry(async () => {
            const { data: d, error } = await supabase.from('accounts').update(updates).eq('id', id).select().single()
            if (error) throw error
            return d as Account
        })
        return data
    },

    /**
     * Delete (soft delete) an account
     */
    async deleteAccount(id: string) {
        const data = await withRetry(async () => {
            const { data: d, error } = await supabase.rpc('delete_account_safely', { p_account_id: id })
            if (error) throw error
            return d
        })
        return data
    },

    /**
     * Reactivate an archived account (set is_active = true)
     */
    async reactivateAccount(id: string) {
        return this.updateAccount(id, { is_active: true })
    },

    /**
     * Get Smart Balance for an account (O(1) using Snapshots)
     */
    async getSmartBalance(accountId: string): Promise<number> {
        const { data, error } = await supabase
            .rpc('get_smart_balance', { p_account_id: accountId })

        if (error) {
            console.error('Error fetching smart balance:', error)
            return 0
        }
        return Number(data) || 0
    },

    /**
     * @deprecated Las cuentas no deben mutarse a 'joint' al vincularse para preservar la propiedad del dueño.
     */
    async promotePersonalToJoint(_userId: string) {
        // No-op: Cuentas personales conservan world: 'personal' para mostrar badge del creador.
        return
    },

    /**
     * Obtiene las cuentas que el usuario creó como 'joint' (compartidas)
     * pero que ahora están en pausa porque el usuario está en contexto personal / Plan Pro o Básico.
     */
    async getPausedJointAccounts(userId?: string): Promise<Account[]> {
        const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
        if (!uid) return []

        const { data, error } = await supabase
            .from('accounts')
            .select('*')
            .eq('user_id', uid)
            .or('world.eq.joint,is_shared.eq.true')
            .eq('is_active', true)
            .order('created_at', { ascending: true })

        if (error) {
            console.error('Error fetching paused joint accounts:', error)
            return []
        }
        return (data || []) as Account[]
    },

    /**
     * Convierte de forma irreversible una cuenta compartida a cuenta personal.
     * Desvincula la cuenta de la pareja anterior y migra sus transacciones a world: 'personal'.
     */
    async convertToPersonal(accountId: string): Promise<Account> {
        const uid = (await supabase.auth.getSession()).data.session?.user?.id
        if (!uid) throw new Error('No authenticated user')

        // 1. Actualizar la cuenta a personal y quitar marca de compartida
        const { data: updatedAccount, error: accError } = await supabase
            .from('accounts')
            .update({ world: 'personal', is_shared: false })
            .eq('id', accountId)
            .eq('user_id', uid)
            .select()
            .single()

        if (accError) throw accError

        // 2. Actualizar las transacciones propias asociadas a esta cuenta
        const { error: txError } = await supabase
            .from('transactions')
            .update({ world: 'personal' })
            .eq('account_id', accountId)
            .eq('user_id', uid)

        if (txError) {
            console.warn('Error updating linked transactions to personal:', txError)
        }

        return updatedAccount as Account
    },

    /**
     * @deprecated Las cuentas compartidas no deben mutarse automáticamente.
     */
    async resetMyAccountsToPersonal(): Promise<boolean> {
        return false
    },

    /**
     * Marca una cuenta como predeterminada para WhatsApp y registros rápidos
     */
    async setDefaultAccount(accountId: string, userId?: string): Promise<Account> {
        const uid = userId ?? (await supabase.auth.getSession()).data.session?.user?.id
        if (!uid) throw new Error('No authenticated user')

        // 1. Quitar marca predeterminada a las demás cuentas del usuario
        await supabase
            .from('accounts')
            .update({ is_default: false })
            .eq('user_id', uid)

        // 2. Marcar la cuenta actual como predeterminada
        const { data, error } = await supabase
            .from('accounts')
            .update({ is_default: true })
            .eq('id', accountId)
            .select()
            .single()

        if (error) throw error
        return data as Account
    }
}
