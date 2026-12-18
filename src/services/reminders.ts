/**
 * CONTROLAT - Recordatorios genéricos
 * Alertas in-app por fecha (Free). Push con OneSignal = Premium (futuro).
 */

import { supabase } from './supabase'

export interface Reminder {
    id: string
    user_id: string
    title: string
    reminder_date: string
    notes: string | null
    recurrence_type: 'none' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'annual'
    completed_at: string | null
    created_at: string
    updated_at: string
    world: 'personal' | 'joint'
}

export interface CreateReminderInput {
    title: string
    reminder_date: string
    notes?: string | null
    recurrence_type?: Reminder['recurrence_type']
    world?: 'personal' | 'joint'
}

export interface UpdateReminderInput {
    title?: string
    reminder_date?: string
    notes?: string | null
    recurrence_type?: Reminder['recurrence_type']
    completed_at?: string | null
    world?: 'personal' | 'joint'
}

export const reminderService = {
    async getAll(userId: string, world?: 'personal' | 'joint', familyUserIds?: string[]): Promise<Reminder[]> {
        let query = supabase
            .from('reminders')
            .select('*')

        if (world === 'joint') {
            // Modo Mancomunado: todos los recordatorios de los miembros de la cuenta mancomunada
            if (familyUserIds && familyUserIds.length > 0) {
                const ids = [...new Set([userId, ...familyUserIds])]
                query = query.in('user_id', ids)
            } else {
                query = query.eq('user_id', userId)
            }
        } else {
            // Modo Personal: únicamente los recordatorios propios del usuario
            query = query.eq('user_id', userId)
        }

        const { data, error } = await query
            .order('reminder_date', { ascending: true })
            .order('created_at', { ascending: true })

        if (error) throw error
        return (data ?? []) as Reminder[]
    },

    async getUpcoming(userId: string, fromDate: string, toDate: string, world?: 'personal' | 'joint', familyUserIds?: string[]): Promise<Reminder[]> {
        let query = supabase
            .from('reminders')
            .select('*')
            .is('completed_at', null)
            .gte('reminder_date', fromDate)
            .lte('reminder_date', toDate)

        if (world === 'joint') {
            if (familyUserIds && familyUserIds.length > 0) {
                const ids = [...new Set([userId, ...familyUserIds])]
                query = query.in('user_id', ids)
            } else {
                query = query.eq('user_id', userId)
            }
        } else {
            query = query.eq('user_id', userId)
        }

        const { data, error } = await query.order('reminder_date', { ascending: true })

        if (error) throw error
        return (data ?? []) as Reminder[]
    },

    async create(userId: string, input: CreateReminderInput): Promise<Reminder> {
        const { data, error } = await supabase
            .from('reminders')
            .insert({
                user_id: userId,
                title: input.title.trim(),
                reminder_date: input.reminder_date,
                notes: input.notes?.trim() || null,
                recurrence_type: input.recurrence_type ?? 'none',
                updated_at: new Date().toISOString(),
                world: input.world || 'personal'
            })
            .select()
            .single()

        if (error) throw error
        return data as Reminder
    },

    async update(id: string, input: UpdateReminderInput): Promise<Reminder> {
        const { data, error } = await supabase
            .from('reminders')
            .update({
                ...input,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select()
            .single()

        if (error) throw error
        return data as Reminder
    },

    async delete(id: string): Promise<void> {
        const { error } = await supabase.from('reminders').delete().eq('id', id)
        if (error) throw error
    },

    async markCompleted(id: string): Promise<Reminder> {
        return this.update(id, { completed_at: new Date().toISOString() })
    },

    /**
     * Auto-Saneamiento: Devuelve a 'personal' los recordatorios que NO deberían ser 'joint'.
     * Un recordatorio es personal si fue creado por el usuario pero marcado como 'joint' 
     * erróneamente durante la migración o creación forzada.
     */
    async resetMyRemindersToPersonal(userId: string): Promise<void> {
        const { error } = await supabase
            .from('reminders')
            .update({ world: 'personal' })
            .eq('user_id', userId)
            .eq('world', 'joint')

        if (error) {
            console.error('Error en resetMyRemindersToPersonal:', error)
            throw error
        }
    }
}

