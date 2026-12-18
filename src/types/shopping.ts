import type { Category, CurrencyCode } from './index'

export type ShoppingListStatus = 'active' | 'completed' | 'archived'

export interface ShoppingList {
    id: string
    user_id: string
    name: string
    status: ShoppingListStatus
    total_estimated: number
    total_real: number
    currency?: CurrencyCode
    scheduled_date?: string
    is_joint?: boolean // Deprecated in favor of world
    world: 'personal' | 'joint'
    created_at: string
}

export interface ShoppingItem {
    id: string
    list_id: string
    name: string
    category_id: string | null
    quantity: number
    estimated_price: number
    real_price: number
    unit?: string
    is_checked: boolean
    created_at: string
    category?: Category
}
