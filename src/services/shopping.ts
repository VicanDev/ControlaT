import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import type { ShoppingList, ShoppingItem, ShoppingListStatus } from '../types/shopping'
import { withRetry } from '../utils/supabaseRetry'
import { todayLocal } from '../utils/dateParser'

export const shoppingService = {
    async getLists(world: 'personal' | 'joint' = 'personal') {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('User not authenticated')

        // Forzamos fresh: true para garantizar visibilidad inmediata de la familia
        const familyIds = await accountMembersService.getAccountFamilyIds(user.id, true)

        let query = supabase
            .from('shopping_lists')
            .select('*')

        if (world === 'personal') {
            // En modo personal: Si no tiene pareja (soltero / Plan Pro / Free), todo lo propio es personal
            if (familyIds.length <= 1) {
                query = query.eq('user_id', user.id)
            } else {
                query = query.eq('world', 'personal').eq('user_id', user.id)
            }
        } else {
            // En modo mancomunado: Visión total (personal + joint)
            query = query.in('user_id', familyIds)
        }

        const { data, error } = await query.order('created_at', { ascending: false })

        if (error) throw error

        // Auto-sanación en background: si no tiene pareja y hay registros con 'joint', normalizarlos a 'personal'
        if (familyIds.length <= 1 && data && data.some((l: any) => l.world === 'joint')) {
            void (async () => {
                try {
                    await supabase
                        .from('shopping_lists')
                        .update({ world: 'personal' })
                        .eq('user_id', user.id)
                        .eq('world', 'joint')
                } catch (e) {
                    console.warn('Auto-sanación de listas de compras falló:', e)
                }
            })()
        }

        return data as ShoppingList[]
    },

    /**
     * Resuelve el problema de la "fusión" en Listas de Compras: devuelve las listas personales del usuario
     * a world:'personal' si fueron marcadas como 'joint' indebidamente.
     */
    async resetMyShoppingListsToPersonal(): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            const { data, error } = await supabase
                .from('shopping_lists')
                .update({ world: 'personal' })
                .eq('user_id', user.id)
                .eq('world', 'joint')
                .select('id')

            if (error) throw error
            return (data || []).length > 0
        } catch (error) {
            console.error('Error resetting shopping lists identity:', error)
            return false
        }
    },

    async bulkUpdateShoppingListsWorld(ids: string[], world: 'personal' | 'joint') {
        if (!ids.length) return true
        return withRetry(async () => {
            const { error } = await supabase
                .from('shopping_lists')
                .update({ world })
                .in('id', ids)
            if (error) throw error
            return true
        })
    },

    async createList(name: string, currency: string = 'PEN', scheduled_date?: string, world: 'personal' | 'joint' = 'personal') {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('User not authenticated')

        return withRetry(async () => {
            const { data, error } = await supabase
                .from('shopping_lists')
                .insert({
                    user_id: user.id,
                    name,
                    currency,
                    scheduled_date: scheduled_date || null,
                    world
                })
                .select()
                .single()
            if (error) throw error
            return data as ShoppingList
        })
    },

    async updateList(id: string, updates: Partial<ShoppingList>) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('shopping_lists')
                .update(updates)
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as ShoppingList
        })
    },

    async updateListStatus(id: string, status: ShoppingListStatus) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('shopping_lists')
                .update({ status })
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as ShoppingList
        })
    },

    async updateListTotals(id: string, total_estimated: number, total_real: number) {
        await withRetry(async () => {
            const { error } = await supabase
                .from('shopping_lists')
                .update({ total_estimated, total_real })
                .eq('id', id)
            if (error) throw error
        })
    },

    async deleteList(id: string) {
        await withRetry(async () => {
            const { error } = await supabase.from('shopping_lists').delete().eq('id', id)
            if (error) throw error
        })
    },

    async duplicateList(listId: string, newName?: string) {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('User not authenticated')

        return withRetry(async () => {
            // 1. Obtener la lista original
            const { data: sourceList, error: listErr } = await supabase
                .from('shopping_lists')
                .select('*')
                .eq('id', listId)
                .single()
            if (listErr || !sourceList) throw listErr || new Error('Lista no encontrada')

            // 2. Obtener los productos originales
            const { data: sourceItems, error: itemsErr } = await supabase
                .from('shopping_items')
                .select('*')
                .eq('list_id', listId)
            if (itemsErr) throw itemsErr

            // 3. Crear la nueva lista activa
            const { data: newList, error: createErr } = await supabase
                .from('shopping_lists')
                .insert({
                    user_id: user.id,
                    name: newName || `${sourceList.name} (Copia)`,
                    currency: sourceList.currency,
                    scheduled_date: todayLocal(),
                    world: sourceList.world,
                    status: 'active',
                    total_estimated: sourceList.total_estimated,
                    total_real: 0
                })
                .select()
                .single()
            if (createErr || !newList) throw createErr || new Error('Error al crear copia de lista')

            // 4. Copiar los productos con checks desmarcados y precio real en 0
            if (sourceItems && sourceItems.length > 0) {
                const itemsToInsert = sourceItems.map(item => ({
                    list_id: newList.id,
                    name: item.name,
                    category_id: item.category_id,
                    quantity: item.quantity,
                    estimated_price: item.estimated_price,
                    real_price: 0,
                    is_checked: false,
                    unit: item.unit
                }))

                const { error: insertItemsErr } = await supabase
                    .from('shopping_items')
                    .insert(itemsToInsert)
                if (insertItemsErr) throw insertItemsErr
            }

            return newList as ShoppingList
        })
    },

    // --- Items ---

    async getItems(listId: string) {
        const { data, error } = await supabase
            .from('shopping_items')
            .select('*, category:categories(*)')
            .eq('list_id', listId)
            .order('created_at', { ascending: true })

        if (error) throw error
        return data as ShoppingItem[]
    },

    async addItem(item: Omit<ShoppingItem, 'id' | 'created_at' | 'is_checked' | 'real_price'>) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('shopping_items')
                .insert({ ...item, is_checked: false, real_price: 0 })
                .select()
                .single()
            if (error) throw error
            return data as ShoppingItem
        })
    },

    async updateItem(id: string, updates: Partial<ShoppingItem>) {
        return withRetry(async () => {
            const { data, error } = await supabase
                .from('shopping_items')
                .update(updates)
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return data as ShoppingItem
        })
    },

    async deleteItem(id: string) {
        await withRetry(async () => {
            const { error } = await supabase.from('shopping_items').delete().eq('id', id)
            if (error) throw error
        })
    }
}
