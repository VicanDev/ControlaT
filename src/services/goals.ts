
import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import { withRetry } from '../utils/supabaseRetry'

export interface Goal {
    id: string
    name: string
    target_amount: number
    current_amount: number
    deadline?: string
    user_id: string
    icon?: string
    emoji?: string
    currency?: string
    world: 'personal' | 'joint'
    is_auto_save?: boolean
    auto_save_amount?: number | null
    auto_save_frequency?: 'monthly' | 'biweekly' | 'weekly' | null
    auto_save_day?: number | null
    auto_save_account_id?: string | null
    auto_save_last_executed?: string | null
    partner_is_auto_save?: boolean
    partner_auto_save_amount?: number | null
    partner_auto_save_frequency?: 'monthly' | 'biweekly' | 'weekly' | null
    partner_auto_save_day?: number | null
    partner_auto_save_account_id?: string | null
    partner_auto_save_last_executed?: string | null
}

export interface GoalLog {
    id: string
    goal_id: string
    transaction_id?: string
    amount_goal_currency: number
    amount_source_currency: number
    source_currency: string
    exchange_rate: number
    description: string
    created_at: string
    user_id: string
}

export const goalService = {
    async getGoals(world?: 'personal' | 'joint'): Promise<Goal[]> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Forzamos fresh: true para garantizar visibilidad inmediata de la familia
            const familyIds = await accountMembersService.getAccountFamilyIds(user.id, true)

            let query = supabase
                .from('goals')
                .select('*')
                .in('user_id', familyIds)

            if (world === 'personal') {
                // En modo personal: Si no tiene pareja (soltero / Plan Pro / Free), todo lo propio es personal
                if (familyIds.length <= 1) {
                    query = query.eq('user_id', user.id)
                } else {
                    query = query.eq('world', 'personal').eq('user_id', user.id)
                }
            } else if (world === 'joint') {
                // EN MODO MANCOMUNADO: VISIBILIDAD TOTAL
                // Traemos tanto lo personal de ambos como lo conjunto
                query = query.in('world', ['personal', 'joint'])
            }

            const { data, error } = await query.order('created_at', { ascending: false })

            if (error) throw error

            // Auto-sanación en background: si no tiene pareja y hay registros con 'joint', normalizarlos a 'personal'
            if (familyIds.length <= 1 && data && data.some((g: any) => g.world === 'joint')) {
                void (async () => {
                    try {
                        await supabase
                            .from('goals')
                            .update({ world: 'personal' })
                            .eq('user_id', user.id)
                            .eq('world', 'joint')
                    } catch (e) {
                        console.warn('Auto-sanación de metas falló:', e)
                    }
                })()
            }
            return data as Goal[]
        } catch (error) {
            console.error('Error fetching goals:', error)
            return []
        }
    },

    /**
     * Create a new goal
     */
    async createGoal(goal: Omit<Goal, 'id'>) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('goals')
                .insert([goal])
                .select()
                .single()
            if (error) throw error
            return data as Goal
        })
    },

    /**
     * Update goal amount
     */
    async updateGoalAmount(id: string, current_amount: number) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('goals')
                .update({ current_amount })
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as Goal
        })
    },

    /**
     * Update goal details
     */
    async updateGoal(id: string, updates: Partial<Omit<Goal, 'id' | 'user_id' | 'created_at'>>) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('goals')
                .update(updates)
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as Goal
        })
    },

    /**
     * Delete a goal (and its logs first to avoid FK constraints)
     */
    async deleteGoal(id: string) {
        await withRetry(async () => {
            // 1. Eliminar goal_logs primero (evita FK constraint si existe)
            const { error: logsError } = await supabase
                .from('goal_logs')
                .delete()
                .eq('goal_id', id)
            if (logsError) {
                // goal_logs puede no existir; si es otro error, lo propagamos
                const isMissingTable = String(logsError.message).toLowerCase().includes('does not exist')
                if (!isMissingTable) throw logsError
            }
            // 2. Eliminar la meta
            const { error } = await supabase.from('goals').delete().eq('id', id)
            if (error) throw error
        })
    },

    /**
     * Register a new contribution log
     */
    async registerGoalLog(log: Omit<GoalLog, 'id' | 'created_at' | 'user_id'>) {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No owner')

        return withRetry(async () => {
            const { data, error } = await supabase
                .from('goal_logs')
                .insert({ ...log, user_id: user.id })
                .select()
                .single()
            if (error) throw error
            return data as GoalLog
        })
    },

    /**
     * Get contribution history for a goal
     */
    async getGoalLogs(goalId: string): Promise<GoalLog[]> {
        const { data, error } = await supabase
            .from('goal_logs')
            .select('*')
            .eq('goal_id', goalId)
            .order('created_at', { ascending: false })

        if (error) throw error
        return data as GoalLog[]
    },

    /**
     * Resuelve el problema de la "fusión" en Metas: devuelve las metas personales del usuario
     * a world:'personal' si fueron marcadas como 'joint' indebidamente.
     */
    async resetMyGoalsToPersonal(): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            const { data, error } = await supabase
                .from('goals')
                .update({ world: 'personal' })
                .eq('user_id', user.id)
                .eq('world', 'joint')
                .select('id')

            if (error) throw error
            return (data || []).length > 0
        } catch (error) {
            console.error('Error resetting goals identity:', error)
            return false
        }
    },

    /**
     * Actualización masiva de Ámbito para Metas.
     * Útil para migrar metas personales a compartidas.
     */
    async bulkUpdateGoalsWorld(goalIds: string[], world: 'personal' | 'joint'): Promise<boolean> {
        try {
            const { error } = await supabase
                .from('goals')
                .update({ world })
                .in('id', goalIds)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error in bulkUpdateGoalsWorld:', error)
            return false
        }
    }
}
