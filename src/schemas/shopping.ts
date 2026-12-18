/**
 * Shopping List Validation Schemas
 * OWASP A03: Injection Prevention
 */

import { z } from 'zod'

// Shopping list creation
export const shoppingListSchema = z.object({
    name: z.string()
        .trim()
        .min(1, 'El nombre es requerido')
        .max(100, 'Nombre muy largo (máx 100 caracteres)'),

    user_id: z.string().uuid('ID de usuario inválido'),
    currency: z.string().optional().default('PEN'),
    scheduled_date: z.string().optional().nullable()
})

// Shopping item schema
export const shoppingItemSchema = z.object({
    list_id: z.string().uuid('ID de lista inválido'),

    name: z.string()
        .trim()
        .min(1, 'El nombre del producto es requerido')
        .max(150, 'Nombre muy largo (máx 150 caracteres)'),

    quantity: z.number()
        .positive('La cantidad debe ser mayor a 0')
        .max(9999, 'Cantidad demasiado grande'),

    unit: z.string().optional().default('un'),

    estimated_price: z.number()
        .nonnegative('El precio estimado no puede ser negativo')
        .max(999999, 'Precio demasiado grande')
        .default(0),

    category_id: z.string().uuid('ID de categoría inválido').nullable().optional()
})

// Shopping item update (for real_price, is_checked)
export const shoppingItemUpdateSchema = z.object({
    real_price: z.number()
        .nonnegative('El precio real no puede ser negativo')
        .max(999999, 'Precio demasiado grande')
        .optional(),

    is_checked: z.boolean().optional(),

    quantity: z.number()
        .positive()
        .max(9999)
        .optional()
})

// Validation helpers
export function validateShoppingList(data: unknown) {
    return shoppingListSchema.safeParse(data)
}

export function validateShoppingItem(data: unknown) {
    return shoppingItemSchema.safeParse(data)
}

export function validateShoppingItemUpdate(data: unknown) {
    return shoppingItemUpdateSchema.safeParse(data)
}

// Types
export type ShoppingListInput = z.infer<typeof shoppingListSchema>
export type ShoppingItemInput = z.infer<typeof shoppingItemSchema>
export type ShoppingItemUpdateInput = z.infer<typeof shoppingItemUpdateSchema>
