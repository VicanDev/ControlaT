import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import type { Event, CreateEventDTO, UpdateEventDTO } from '../types/events'
import { withRetry } from '../utils/supabaseRetry'
import { validateEvent } from '../schemas/financial'

export const eventService = {
    async getEvents(world: 'personal' | 'joint' = 'personal') {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No authenticated user')

        // Forzamos fresh: true para garantizar visibilidad inmediata de la familia
        const familyIds = await accountMembersService.getAccountFamilyIds(user.id, true)

        let query = supabase.from('events').select('*')

        if (world === 'personal') {
            // En modo personal: Si no tiene pareja (soltero / Plan Pro / Free), todo lo propio es personal
            if (familyIds.length <= 1) {
                query = query.eq('user_id', user.id)
            } else {
                query = query.eq('user_id', user.id).eq('world', 'personal')
            }
        } else {
            // En modo mancomunado: Visión total (personal + joint)
            query = query.in('user_id', familyIds)
        }

        const { data, error } = await query.order('created_at', { ascending: false })

        if (error) throw error

        // Auto-sanación en background: si no tiene pareja y hay eventos con 'joint', normalizarlos a 'personal'
        if (familyIds.length <= 1 && data && data.some((e: any) => e.world === 'joint')) {
            void (async () => {
                try {
                    await supabase
                        .from('events')
                        .update({ world: 'personal' })
                        .eq('user_id', user.id)
                        .eq('world', 'joint')
                } catch (e) {
                    console.warn('Auto-sanación de eventos falló:', e)
                }
            })()
        }

        return data as Event[]
    },

    async getEventById(id: string) {
        const { data, error } = await supabase
            .from('events')
            .select('*')
            .eq('id', id)
            .single()

        if (error) throw error
        return data as Event
    },

    async createEvent(event: CreateEventDTO) {
        // OWASP A03: Validate input before inserting
        const validation = validateEvent({
            ...event,
            status: 'active'
        })

        if (!validation.success) {
            const error = validation.error.issues[0]
            throw new Error(`Validación fallida: ${error.message}`)
        }

        return withRetry(async () => {
            const { data, error } = await supabase
                .from('events')
                .insert(validation.data)
                .select()
                .single()
            if (error) throw error
            return data as Event
        })
    },

    async updateEvent(id: string, updates: UpdateEventDTO) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('events')
                .update(updates)
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as Event
        })
    },

    async deleteEvent(id: string) {
        await withRetry(async () => {
            const { error } = await supabase.from('events').delete().eq('id', id)
            if (error) throw error
        })
    },

    async getEventStats(eventId: string) {
        const { data: event } = await supabase
            .from('events')
            .select('currency')
            .eq('id', eventId)
            .single()

        const { data, error } = await supabase
            .from('transactions')
            .select('amount, type, currency, exchange_rate')
            .eq('event_id', eventId)

        if (error) throw error

        const eventCurrency = event?.currency || 'PEN'

        // Calculate totals converting everything to the EVENT's currency
        // 1. Convert any transaction to PEN (base)
        // 2. Convert PEN to Event Currency
        const totalSpent = data
            .filter((t: any) => t.type === 'expense')
            .reduce((sum: number, t: any) => {
                const amountInPen = Number(t.amount) * (Number(t.exchange_rate) || 1)
                return sum + amountInPen
            }, 0)

        const totalIncome = data
            .filter((t: any) => t.type === 'income')
            .reduce((sum: number, t: any) => {
                const amountInPen = Number(t.amount) * (Number(t.exchange_rate) || 1)
                return sum + amountInPen
            }, 0)

        return { totalSpent, totalIncome, eventCurrency }
    },

    async getEventTransactions(eventId: string) {
        const { data, error } = await supabase
            .from('transactions')
            .select(`
                *,
                categories (
                    id,
                    name,
                    icon,
                    color
                )
            `)
            .eq('event_id', eventId)
            .order('date', { ascending: false })

        if (error) throw error
        return data
    },

    /**
     * Auto-Saneamiento: Devuelve a 'personal' los eventos que NO deberían ser 'joint'.
     */
    async resetMyEventsToPersonal(userId: string): Promise<void> {
        await withRetry(async () => {
            const { error } = await supabase
                .from('events')
                .update({ world: 'personal' })
                .eq('user_id', userId)
                .eq('world', 'joint')

            if (error) {
                console.error('Error en resetMyEventsToPersonal:', error)
                throw error
            }
        })
    },

    /**
     * Rescate Quirúrgico: Migra múltiples eventos marcados como 'personal' a un mundo específico.
     * Útil para reparar errores de creación de identidad recientes.
     */
    async bulkUpdateEventsWorld(ids: string[], world: 'personal' | 'joint'): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            const { error } = await supabase
                .from('events')
                .update({ world })
                .in('id', ids)
                .eq('user_id', user.id)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error in bulk identity update (events):', error)
            return false
        }
    }
}
