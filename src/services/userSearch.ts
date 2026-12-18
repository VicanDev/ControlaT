import { supabase } from './supabase'
import type { Profile } from '../types'

export const userSearchService = {
    /**
     * Busca un perfil por email exacto
     */
    async getUserByEmail(email: string): Promise<Profile | null> {
        if (!email || !email.includes('@')) return null

        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id, email, full_name, avatar_url')
                .eq('email', email.toLowerCase())
                .single()

            if (error) {
                if (error.code === 'PGRST116') return null // No encontrado
                throw error
            }

            return data as Profile
        } catch (error) {
            console.error('Error searching user by email:', error)
            return null
        }
    }
}
