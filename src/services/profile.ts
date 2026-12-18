// ------------------------------------------------------------------
// Servicio de Perfiles (Profiles)
// ------------------------------------------------------------------
// Gestiona la información extendida del usuario (Estado Premium, Plan, etc.)
// ------------------------------------------------------------------

import { supabase } from './supabase'
import type { Profile } from '../types'
import { userService } from './user'

export const profileService = {
    /**
     * Obtiene el perfil del usuario actual.
     */
    async getProfile() {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return null

            return await userService.getProfile(user.id)
        } catch (error) {
            console.error('Error al obtener perfil:', error)
            return null
        }
    },

    /**
     * Actualiza datos del perfil (delegando a userService para sanitización y sincronización de Auth)
     */
    async updateProfile(updates: Partial<Profile>) {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No user')

            await userService.updateProfile(user.id, updates)
        } catch (error) {
            console.error('Error al actualizar perfil:', error)
            throw error
        }
    }
}

