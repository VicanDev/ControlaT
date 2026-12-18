// =====================================================
// CONTROLAT - ACCOUNT MEMBERS SERVICE
// Servicio para gestionar miembros de cuenta mancomunada
// =====================================================

import { supabase } from './supabase'
import { withRetry } from '../utils/supabaseRetry'
import type {
    AccountMember,
    CreateAccountMemberInput,
    AccountRole,
    MemberStatus
} from '../types/jointAccount'

export const accountMembersService = {
    /**
     * Obtener todos los miembros de una cuenta
     */
    async getAccountMembers(accountOwnerId: string): Promise<AccountMember[]> {
        try {
            const { data, error } = await supabase
                .from('account_members')
                .select(`
                    *,
                    member_profile:profiles!member_user_id(
                        id,
                        email,
                        full_name,
                        avatar_url,
                        is_premium,
                        subscription_tier,
                        plan_type,
                        is_admin,
                        subscription_end_date
                    ),
                    owner_profile:profiles!account_owner_id(
                        id,
                        email,
                        full_name,
                        avatar_url,
                        is_premium,
                        subscription_tier,
                        plan_type,
                        is_admin,
                        subscription_end_date
                    )
                `)
                .eq('account_owner_id', accountOwnerId)
                .eq('status', 'active')
                .order('joined_at', { ascending: false })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error fetching account members:', error)
            throw error
        }
    },

    /**
     * Obtener cuentas donde soy miembro
     */
    async getMyMemberships(userId: string): Promise<AccountMember[]> {
        try {
            const { data, error } = await supabase
                .from('account_members')
                .select(`
                    *,
                    owner_profile:profiles!account_owner_id(
                        id,
                        email,
                        full_name,
                        avatar_url,
                        is_premium,
                        subscription_tier,
                        plan_type,
                        is_admin,
                        subscription_end_date
                    )
                `)
                .eq('member_user_id', userId)
                .eq('status', 'active')
                .order('joined_at', { ascending: false })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error fetching my memberships:', error)
            throw error
        }
    },

    /**
     * Verificar si un usuario es miembro de una cuenta
     */
    async isMember(accountOwnerId: string, userId: string): Promise<boolean> {
        try {
            const { data, error } = await supabase
                .from('account_members')
                .select('id')
                .eq('account_owner_id', accountOwnerId)
                .eq('member_user_id', userId)
                .eq('status', 'active')
                .single()

            if (error && error.code !== 'PGRST116') throw error // PGRST116 = no rows
            return !!data
        } catch (error) {
            console.error('Error checking membership:', error)
            return false
        }
    },

    /**
     * Obtener rol de un miembro
     */
    async getMemberRole(accountOwnerId: string, userId: string): Promise<AccountRole | null> {
        try {
            const { data, error } = await supabase
                .from('account_members')
                .select('role')
                .eq('account_owner_id', accountOwnerId)
                .eq('member_user_id', userId)
                .eq('status', 'active')
                .single()

            if (error) return null
            return data?.role as AccountRole
        } catch (error) {
            console.error('Error getting member role:', error)
            return null
        }
    },

    /**
     * Agregar miembro a cuenta
     */
    async addMember(input: CreateAccountMemberInput): Promise<AccountMember> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const data = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('account_members')
                    .upsert(
                        [{ ...input, invited_by: input.invited_by || user.id, permissions: input.permissions || undefined, status: 'active' }],
                        { onConflict: 'account_owner_id, member_user_id' }
                    )
                    .select(`*, member_profile:profiles!member_user_id(id, email, full_name, avatar_url)`)
                    .single()
                if (error) throw error
                return d
            })

            // ⚡ Invalidate cache so next queries pick up the new member
            this.invalidateFamilyIdsCache()

            // Log activity
            await this.logActivity(
                input.account_owner_id,
                user.id,
                'invited',
                'member',
                data.id
            )

            return data
        } catch (error) {
            console.error('Error adding member:', error)
            throw error
        }
    },

    /**
     * Actualizar rol de miembro
     */
    async updateMemberRole(
        memberId: string,
        role: AccountRole
    ): Promise<AccountMember> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const data = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('account_members')
                    .update({ role })
                    .eq('id', memberId)
                    .select()
                    .single()
                if (error) throw error
                return d
            })

            // Log activity
            await this.logActivity(
                data.account_owner_id,
                user.id,
                'updated',
                'member',
                memberId,
                { new_role: role }
            )

            return data
        } catch (error) {
            console.error('Error updating member role:', error)
            throw error
        }
    },

    /**
     * Eliminar miembro de cuenta
     */
    async removeMember(memberId: string): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            await withRetry(async () => {
                const { error } = await supabase
                    .from('account_members')
                    .update({ status: 'removed' as MemberStatus })
                    .eq('id', memberId)
                if (error) throw error
            })

            // ⚡ Invalidate cache so next queries reflect the removal
            this.invalidateFamilyIdsCache()

            // 🛡️ Auto-normalizar deudas, presupuestos, metas, suscripciones, listas de compras y eventos a personal para no dejar datos huérfanos/ocultos
            try {
                await Promise.allSettled([
                    supabase.from('debts').update({ world: 'personal' }).eq('user_id', user.id).eq('world', 'joint'),
                    supabase.from('budgets').update({ world: 'personal' }).eq('user_id', user.id).eq('world', 'joint'),
                    supabase.from('goals').update({ world: 'personal' }).eq('user_id', user.id).eq('world', 'joint'),
                    supabase.from('subscriptions').update({ world: 'personal' }).eq('user_id', user.id).eq('world', 'joint'),
                    supabase.from('shopping_lists').update({ world: 'personal' }).eq('user_id', user.id).eq('world', 'joint'),
                    supabase.from('events').update({ world: 'personal' }).eq('user_id', user.id).eq('world', 'joint')
                ])
            } catch (syncErr) {
                console.warn('Error auto-migrando datos a personal al salir de pareja:', syncErr)
            }

            // Log activity
            await this.logActivity(
                user.id,
                user.id,
                'removed',
                'member',
                memberId
            )
        } catch (error) {
            console.error('Error removing member:', error)
            throw error
        }
    },

    /**
     * Salir de una cuenta mancomunada
     */
    async leaveMembership(memberId: string): Promise<void> {
        try {
            await this.removeMember(memberId)
        } catch (error) {
            console.error('Error leaving membership:', error)
            throw error
        }
    },

    /**
     * Log de actividad (helper privado)
     */
    async logActivity(
        accountId: string,
        userId: string,
        action: string,
        resourceType: string,
        resourceId: string,
        metadata: Record<string, any> = {}
    ): Promise<void> {
        try {
            await supabase
                .from('activity_log')
                .insert([{
                    account_id: accountId,
                    user_id: userId,
                    action,
                    resource_type: resourceType,
                    resource_id: resourceId,
                    metadata,
                    ip_address: null, // Could get from headers
                    user_agent: navigator.userAgent
                }])
        } catch (error) {
            // Log error but don't throw - activity log is not critical
            console.error('Error logging activity:', error)
        }
    },

    /**
     * Obtener todos los IDs de usuarios en mi "familia" (Cuenta Mancomunada)
     * Si soy dueño: mi ID + IDs de mis miembros activos
     * Si soy miembro: ID del dueño + mi ID + IDs de otros miembros
     *
     * ⚡ OPTIMIZED: In-memory cache (5 min TTL) to avoid N+1 Supabase calls.
     * The cache is session-scoped (lives in RAM) and is invalidated when a
     * member is added or removed via addMember / removeMember.
     */
    _familyIdsCache: null as null | Map<string, { ids: string[]; expiresAt: number }>,

    _getFamilyIdsCache(): Map<string, { ids: string[]; expiresAt: number }> {
        if (!this._familyIdsCache) {
            this._familyIdsCache = new Map()
        }
        return this._familyIdsCache
    },

    invalidateFamilyIdsCache(userId?: string) {
        if (userId) {
            this._getFamilyIdsCache().delete(userId)
        } else {
            this._familyIdsCache = null
        }
    },

    async getAccountFamilyIds(currentUserId: string, force = false): Promise<string[]> {
        if (force) {
            this.invalidateFamilyIdsCache(currentUserId)
        }

        const CACHE_TTL_MS = 60 * 1000 // 1 minute (reduced from 5 for better responsiveness)
        const cache = this._getFamilyIdsCache()
        const cached = cache.get(currentUserId)

        if (cached && Date.now() < cached.expiresAt) {
            return cached.ids
        }

        try {
            // ⚡ Usar el RPC unificado que infaliblemente retorna los IDs de la familia
            // ignorando restricciones RLS de tablas anidadas y unificando la lógica DB-Frontend.
            const { data, error } = await supabase.rpc('get_account_family_ids_rpc')
            if (error) throw error
            
            // Supabase RPC can return array of strings OR array of objects depending on PostgREST version
            const idsList = (data as any[] || []).map(item => {
                if (typeof item === 'string') return item
                if (typeof item === 'object' && item !== null) {
                    return item.family_id || item.get_account_family_ids_rpc || Object.values(item)[0]
                }
                return currentUserId
            })

            const ids = Array.from(new Set(idsList))
            
            // Si por alguna razón el RPC no me incluye, me aseguro de estar
            if (!ids.includes(currentUserId)) {
                ids.push(currentUserId)
            }

            // Store in cache
            cache.set(currentUserId, { ids, expiresAt: Date.now() + CACHE_TTL_MS })
            return ids

        } catch (error) {
            console.error('Error getting family IDs via RPC:', error)
            return [currentUserId] // Fallback seguro
        }
    }
}
