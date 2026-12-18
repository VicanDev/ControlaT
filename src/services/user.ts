import { supabase } from './supabase'
import type { Profile } from '../types'
import { withRetry } from '../utils/supabaseRetry'
import { logger } from '../utils/logger'

export const userService = {
    async getProfile(userId: string) {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single()

            if (error) throw error
            return data as Profile
        } catch (error) {
            logger.error('Error fetching profile:', error)
            return null
        }
    },

    async updateProfile(userId: string, updates: Partial<Profile>) {
        try {
            logger.log('Attempting to update profile for:', userId, 'with updates:', updates)

            // 1. Filtrar únicamente campos editables para no enviar IDs ni columnas del sistema a la BD
            const safeUpdates: Record<string, any> = {}
            if (updates.full_name !== undefined) safeUpdates.full_name = updates.full_name ? updates.full_name.trim() : ''
            if (updates.occupation !== undefined) safeUpdates.occupation = updates.occupation ? updates.occupation.trim() : null
            if (updates.avatar_url !== undefined) safeUpdates.avatar_url = updates.avatar_url
            if (updates.country !== undefined) safeUpdates.country = updates.country
            if (updates.currency !== undefined) safeUpdates.currency = updates.currency
            if (updates.savings_goal !== undefined) safeUpdates.savings_goal = updates.savings_goal
            if (updates.has_seen_tutorial !== undefined) safeUpdates.has_seen_tutorial = updates.has_seen_tutorial
            if (updates.has_seen_onboarding !== undefined) safeUpdates.has_seen_onboarding = updates.has_seen_onboarding
            if (updates.ref_code !== undefined) safeUpdates.ref_code = updates.ref_code

            // 2. Si cambió el nombre, sincronizar también en la sesión de Supabase Auth
            if (safeUpdates.full_name !== undefined) {
                try {
                    await supabase.auth.updateUser({
                        data: { full_name: safeUpdates.full_name }
                    })
                } catch (authErr) {
                    logger.warn('Could not update user metadata in auth.users:', authErr)
                }
            }

            if (Object.keys(safeUpdates).length === 0) {
                return true
            }

            // 3. First check if profile exists
            const { data: existing, error: fetchError } = await supabase
                .from('profiles')
                .select('id')
                .eq('id', userId)
                .maybeSingle()

            if (fetchError || !existing) {
                await withRetry(async () => {
                    const { error: insertError } = await supabase
                        .from('profiles')
                        .insert({ id: userId, ...safeUpdates })
                    if (insertError) throw insertError
                })
            } else {
                await withRetry(async () => {
                    const { error } = await supabase
                        .from('profiles')
                        .update(safeUpdates)
                        .eq('id', userId)
                    if (error) throw error
                })
            }

            // Notificar a toda la aplicación de manera inmediata
            try {
                window.dispatchEvent(new CustomEvent('controlat-profile-changed', { detail: safeUpdates }))
            } catch {}

            return true
        } catch (error) {
            console.error('Error updating profile:', error)
            throw error
        }
    },

    async deleteAccount() {
        try {
            logger.log('Initiating secure account deletion via RPC...')
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No valid session')

            // Call the secure Database Function (admin_delete_user)
            // This bypasses RLS and deletes auth.users + all data
            const { error } = await supabase.rpc('admin_delete_user', {
                target_user_id: user.id
            })

            if (error) {
                console.error('RPC Error:', error)
                throw error
            }

            // Client-side cleanup just in case
            await supabase.auth.signOut()
            return true
        } catch (error) {
            console.error('Error deleting account:', error)
            throw error
        }
    },

    async getAuthMethods() {
        try {
            const { data, error } = await supabase.rpc('check_user_auth_methods')
            if (error) throw error
            return data as {
                has_password: boolean
                has_google: boolean
                has_email: boolean
                is_dual_access: boolean
            }
        } catch (err) {
            logger.warn('Could not check auth methods via RPC:', err)
            return null
        }
    }
}
