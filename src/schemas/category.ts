/**
 * Category Validation Schemas
 * OWASP A03: Injection Prevention
 */

import { z } from 'zod'

export const categorySchema = z.object({
    name: z.string()
        .trim()
        .min(1, 'El nombre es requerido')
        .max(50, 'Nombre muy largo (máx 50 caracteres)'),

    type: z.enum(['income', 'expense'], {
        message: 'Tipo debe ser income o expense'
    }),

    color: z.string()
        .regex(/^#[0-9A-Fa-f]{6}$/, 'Color debe ser formato hex (#RRGGBB)')
        .optional()
        .nullable(),

    icon: z.string()
        .max(10, 'Icono muy largo')
        .optional()
        .nullable(),

    user_id: z.string().uuid('ID de usuario inválido')
})

export const categoryUpdateSchema = categorySchema.partial().omit({ user_id: true })

export function validateCategory(data: unknown) {
    return categorySchema.safeParse(data)
}

export function validateCategoryUpdate(data: unknown) {
    return categoryUpdateSchema.safeParse(data)
}

export type CategoryInput = z.infer<typeof categorySchema>
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>
