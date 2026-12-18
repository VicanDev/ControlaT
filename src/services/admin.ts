import { supabase } from './supabase'
import { logger } from '../utils/logger'
import type { Category } from '../types'

export interface Announcement {
    id: string
    created_at: string
    message: string
    type: 'info' | 'warning' | 'success'
    active: boolean
}

export const adminService = {
    // --- User Stats (Optimized) ---
    async getUserStats() {
        try {
            const { data, error } = await supabase.rpc('admin_get_user_stats')
            if (error) throw error
            return data
        } catch (error) {
            console.error('Error fetching optimized user stats:', error)
            throw error
        }
    },

    // --- Admin Logs ---
    async logAdminAction(action: string, metadata: any = {}) {
        try {
            // We use the existing analytics_events table with a special category
            const { user } = (await supabase.auth.getUser()).data
            await supabase.from('analytics_events').insert({
                event_name: 'admin_action',
                path: '/admin',
                user_id: user?.id,
                metadata: {
                    ...metadata,
                    action,
                    admin_email: user?.email,
                    timestamp: new Date().toISOString()
                }
            })
        } catch (error) {
            console.warn('Could not log admin action', error)
        }
    },

    // --- Announcements ---
    async getAnnouncements() {
        try {
            const { data, error } = await supabase
                .from('announcements')
                .select('*')
                .order('created_at', { ascending: false })
            if (error) throw error
            return data as Announcement[]
        } catch (error) {
            console.error('Error fetching announcements:', error)
            return []
        }
    },

    async getActiveAnnouncement() {
        try {
            const { data, error } = await supabase
                .from('announcements')
                .select('*')
                .eq('active', true)
                .order('created_at', { ascending: false })
                .limit(1)
                .single()

            if (error && error.code !== 'PGRST116') throw error // Ignore 'no rows' error
            return data as Announcement | null
        } catch (error) {
            // silent fail for public checks
            return null
        }
    },

    async createAnnouncement(message: string, type: 'info' | 'warning' | 'success') {
        try {
            // First, deactivate all others to avoid clutter? Or allow multiple?
            // Let's allow multiple but typically one is active.
            const { data, error } = await supabase
                .from('announcements')
                .insert({ message, type, active: true })
                .select()
                .single()
            if (error) throw error
            return data
        } catch (error) {
            console.error('Error creating announcement:', error)
            throw error
        }
    },

    async toggleAnnouncement(id: string, active: boolean) {
        try {
            const { error } = await supabase
                .from('announcements')
                .update({ active })
                .eq('id', id)
            if (error) throw error
        } catch (error) {
            throw error
        }
    },

    async deleteAnnouncement(id: string) {
        try {
            const { error } = await supabase
                .from('announcements')
                .delete()
                .eq('id', id)
            if (error) throw error
        } catch (error) {
            throw error
        }
    },

    // --- Global Categories ---
    async getGlobalCategories() {
        try {
            // Global categories have user_id IS NULL (or specific admin ID if configured, but NULL is cleaner for 'system')
            // How to query NULL? .is('user_id', null)
            const { data, error } = await supabase
                .from('categories')
                .select('*')
                .is('user_id', null)
                .order('name')

            if (error) throw error
            return data as Category[]
        } catch (error) {
            console.error('Error fetching global categories:', error)
            return []
        }
    },

    async updateCategory(id: string, updates: Partial<Category>) {
        try {
            const { error } = await supabase
                .from('categories')
                .update(updates)
                .eq('id', id)
            if (error) throw error
        } catch (error) {
            throw error
        }
    },

    async createGlobalCategory(category: { name: string; type: 'income' | 'expense'; icon: string; color: string }) {
        try {
            const { data, error } = await supabase
                .from('categories')
                .insert({ ...category, user_id: null }) // Explicit null for global
                .select()
                .single()
            if (error) throw error
            return data
        } catch (error) {
            throw error
        }
    },

    // --- User Management ---
    async deleteUser(userId: string) {
        try {
            // 1. Attempt to use the robust RPC
            // We REMOVED the fallback because it causes "Ghost Users" (Auth user remains -> Profile re-created)
            const { error: rpcError } = await supabase.rpc('admin_delete_user', {
                target_user_id: userId
            })

            if (rpcError) {
                console.error('RPC admin_delete_user failed:', rpcError)
                throw new Error(`Error del Servidor (RPC): ${rpcError.message || rpcError.details || 'Fallo desconocido'}`)
            }

            return true
        } catch (error) {
            console.error('Error deleting user:', error)
            throw error
        }
    },

    // --- Activity Tracking ---
    async updateLastLogin(userId: string) {
        try {
            // We just fire and forget. No need to await strictly if it fails.
            await this.logAdminAction('update_last_login', { target_user_id: userId })
            await supabase
                .from('profiles')
                .update({ last_login: new Date().toISOString() })
                .eq('id', userId)
        } catch (error) {
            // Ignore errors (e.g. if column doesn't exist yet)
            console.warn('Could not update last_login', error)
        }
    },

    async updateUserEmail(userId: string, newEmail: string) {
        try {
            const { error } = await supabase.rpc('admin_update_user_email', {
                target_user_id: userId,
                new_email: newEmail
            })
            if (error) throw error
            await this.logAdminAction('update_user_email', { target_user_id: userId, new_email: newEmail })
            return true
        } catch (error) {
            console.error('Error updating user email:', error)
            throw error
        }
    },

    async updateUserPassword(userId: string, newPassword: string) {
        try {
            const { error } = await supabase.rpc('admin_update_user_password', {
                target_user_id: userId,
                new_password: newPassword
            })
            if (error) throw error
            await this.logAdminAction('update_user_password', { target_user_id: userId })
            return true
        } catch (error) {
            console.error('Error updating user password:', error)
            throw error
        }
    },

    async updateUserSubscription(
        userId: string,
        tier: 'basic' | 'pro' | 'controlatodo',
        isPremium: boolean,
        planType: string,
        endDate: string | null,
        source: string = 'admin_manual'
    ) {
        try {
            // 1. Llamar la RPC segura (SECURITY DEFINER) que verifica is_admin en BD
            const { data: rawData, error: rpcError } = await supabase.rpc('admin_update_user_subscription', {
                target_user_id: userId,
                p_tier: tier,
                p_is_premium: isPremium,
                p_plan_type: planType,
                p_end_date: endDate,
                p_source: source
            })

            // La RPC retorna JSONB — puede llegar como objeto o como string serializado
            let rpcResult: { success: boolean; error?: string } | null = null
            if (rawData !== null && rawData !== undefined) {
                rpcResult = typeof rawData === 'string' ? JSON.parse(rawData) : rawData as any
            }

            logger.log('[Admin] RPC admin_update_user_subscription →', { rpcError, rpcResult })

            // Si hubo error de Supabase en la llamada a la RPC
            if (rpcError) {
                throw new Error(`Error al llamar la RPC: ${rpcError.message}`)
            }

            // Si la RPC se ejecutó pero devolvió success=false (ej: "no eres admin")
            if (rpcResult && rpcResult.success === false) {
                throw new Error(rpcResult.error || 'La RPC rechazó la operación. Verifica que tu perfil tenga is_admin = true en Supabase.')
            }

            // Si llegamos aquí, la RPC tuvo éxito (success = true)
            await this.logAdminAction('update_user_subscription', {
                target_user_id: userId,
                tier,
                is_premium: isPremium,
                subscription_end_date: endDate,
                subscription_source: source
            })
            return true
        } catch (error) {
            console.error('Error in updateUserSubscription:', error)
            throw error
        }
    },

    // --- Analytics Engine V2 ---
    async getAnalyticsOverview() {
        try {
            const { data, error } = await supabase.rpc('get_admin_analytics_overview')
            if (error) throw error

            // Enriquecer con profiles y account_members para sincronizar tiers y roles de pareja
            if (data && Array.isArray((data as any).users)) {
                try {
                    const [profilesRes, membersRes] = await Promise.all([
                        supabase
                            .from('profiles')
                            .select('id, email, full_name, is_admin, subscription_tier, plan_type, is_premium, subscription_end_date, subscription_source'),
                        supabase
                            .from('account_members')
                            .select('account_owner_id, member_user_id, status')
                            .eq('status', 'active')
                    ])
                    
                    const profiles = profilesRes.data || []
                    const members = membersRes.data || []

                    const profileMap = new Map(profiles.map(p => [p.id, p]))
                    const ownerToMember = new Map(members.map(m => [m.account_owner_id, m.member_user_id]))
                    const memberToOwner = new Map(members.map(m => [m.member_user_id, m.account_owner_id]))

                    ;(data as any).users = (data as any).users.map((u: any) => {
                        const p = profileMap.get(u.id)

                        let joint_role: 'owner' | 'member' | undefined
                        let partner_email: string | null = null
                        let partner_name: string | null = null

                        if (ownerToMember.has(u.id)) {
                            joint_role = 'owner'
                            const partner = profileMap.get(ownerToMember.get(u.id)!)
                            partner_email = partner?.email || null
                            partner_name = partner?.full_name || null
                        } else if (memberToOwner.has(u.id)) {
                            joint_role = 'member'
                            const owner = profileMap.get(memberToOwner.get(u.id)!)
                            partner_email = owner?.email || null
                            partner_name = owner?.full_name || null
                        }

                        return {
                            ...u,
                            subscription_tier: p?.subscription_tier || u.subscription_tier || 'basic',
                            subscription_source: p?.subscription_source || u.subscription_source || (
                                p?.plan_type === 'Prueba30' || p?.plan_type === 'Prueba14' ? 'trial' :
                                p?.is_admin || p?.plan_type === 'ETERNO' ? 'admin_manual' :
                                null
                            ),
                            is_premium: p?.is_premium !== undefined ? p.is_premium : u.is_premium,
                            plan_type: p?.plan_type || u.plan_type,
                            subscription_end_date: p?.subscription_end_date !== undefined ? p.subscription_end_date : u.subscription_end_date,
                            joint_role,
                            partner_email,
                            partner_name
                        }
                    })
                } catch (enrichErr) {
                    console.warn('Could not enrich admin users with profiles and account_members', enrichErr)
                }
            }

            return data
        } catch (error) {
            console.error('Error fetching analytics overview:', error)
            throw error
        }
    },

    async getBehaviorLogs(limit = 50) {
        try {
            const { data, error } = await supabase
                .from('analytics_events')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(limit)
            if (error) throw error
            return data
        } catch (error) {
            console.error('Error fetching logs:', error)
            return []
        }
    },

    /** Funnel admin: conteos agregados en servidor (sin límite de filas). Requiere migración admin_growth_funnel_summary. */
    async getGrowthFunnelSummary() {
        const { data, error } = await supabase.rpc('admin_growth_funnel_summary')
        if (error) throw error
        return data as {
            days_7: Record<string, number>
            days_30: Record<string, number>
        }
    }
}
