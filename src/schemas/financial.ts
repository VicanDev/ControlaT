/**
 * Goal/Budget/Debt Validation Schemas
 * OWASP A03: Injection Prevention
 */

import { z } from 'zod'

// Goal schema
export const goalSchema = z.object({
    name: z.string()
        .trim()
        .min(1, 'El nombre es requerido')
        .max(100, 'Nombre muy largo'),

    target_amount: z.number()
        .positive('El monto objetivo debe ser mayor a 0')
        .max(999999999, 'Monto demasiado grande'),

    current_amount: z.number()
        .nonnegative('El monto actual no puede ser negativo')
        .max(999999999, 'Monto demasiado grande')
        .default(0),

    deadline: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido')
        .optional()
        .nullable(),

    category_id: z.string().uuid().optional().nullable(),
    icon: z.string().optional().nullable(),
    emoji: z.string().optional().nullable(),
    user_id: z.string().uuid(),
    currency: z.string().optional().default('PEN'),
    world: z.enum(['personal', 'joint']).optional(),
    is_auto_save: z.boolean().optional().default(false),
    auto_save_amount: z.number().positive('El monto a ahorrar debe ser mayor a 0').optional().nullable(),
    auto_save_frequency: z.enum(['monthly', 'biweekly', 'weekly']).optional().nullable(),
    auto_save_day: z.number().int().min(1).max(31).optional().nullable(),
    auto_save_account_id: z.string().uuid().optional().nullable(),
    auto_save_last_executed: z.string().optional().nullable(),
    partner_is_auto_save: z.boolean().optional().default(false),
    partner_auto_save_amount: z.number().positive('El monto a ahorrar debe ser mayor a 0').optional().nullable(),
    partner_auto_save_frequency: z.enum(['monthly', 'biweekly', 'weekly']).optional().nullable(),
    partner_auto_save_day: z.number().int().min(1).max(31).optional().nullable(),
    partner_auto_save_account_id: z.string().uuid().optional().nullable(),
    partner_auto_save_last_executed: z.string().optional().nullable()
})

// Budget schema
export const budgetSchema = z.object({
    category_id: z.string().uuid('ID de categoría inválido'),

    amount: z.number()
        .positive('El monto debe ser mayor a 0')
        .max(999999999, 'Monto demasiado grande'),

    period: z.enum(['monthly', 'weekly', 'yearly'], {
        message: 'Periodo inválido'
    }),

    user_id: z.string().uuid()
})

// Subscription schema with date validation
export const subscriptionSchema = z.object({
    description: z.string()
        .trim()
        .min(1, 'El nombre del servicio es requerido')
        .max(100, 'Nombre muy largo'),

    amount: z.number()
        .positive('El monto debe ser mayor a 0')
        .max(999999999, 'Monto demasiado grande'),

    billing_day: z.number()
        .int('El día debe ser un número entero')
        .min(1, 'El día debe ser entre 1 y 31')
        .max(31, 'El día debe ser entre 1 y 31'),

    billing_month: z.number()
        .int('El mes debe ser un número entero')
        .min(1, 'El mes debe ser entre 1 y 12')
        .max(12, 'El mes debe ser entre 1 y 12')
        .optional()
        .nullable(), // Only required for yearly subscriptions

    frequency: z.enum(['monthly', 'yearly'], {
        message: 'Frecuencia debe ser monthly o yearly'
    }),

    category_id: z.string().uuid('ID de categoría inválido').nullable().optional(),
    user_id: z.string().uuid(),
    active: z.boolean().default(true),
    currency: z.string().optional().default('PEN'),
    world: z.enum(['personal', 'joint']).optional()
}).refine((data) => {
    // Validate that day+month combination is valid (prevent Feb 30, etc.)
    if (data.frequency === 'yearly' && data.billing_month && data.billing_day) {
        const testDate = new Date(2024, data.billing_month - 1, data.billing_day)
        // Check if the date rolled over to next month (invalid date)
        return testDate.getMonth() === data.billing_month - 1 && testDate.getDate() === data.billing_day
    }
    return true
}, {
    message: 'Fecha inválida (ej: 30 de Febrero no existe)',
    path: ['billing_day']
})

// Debt schema
export const debtSchema = z.object({
    person: z.string()
        .trim()
        .min(1, 'El nombre de la persona es requerido')
        .max(100, 'Nombre muy largo'),

    description: z.string()
        .max(500, 'Descripción muy larga')
        .optional()
        .nullable(),

    total_amount: z.number()
        .positive('El monto total debe ser mayor a 0')
        .max(999999999, 'Monto demasiado grande'),

    paid_amount: z.number()
        .nonnegative('El monto pagado no puede ser negativo')
        .max(999999999, 'Monto demasiado grande')
        .default(0),

    due_date: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido')
        .optional()
        .nullable(),

    type: z.enum(['payable', 'receivable'], {
        message: 'Tipo debe ser payable o receivable'
    }),

    user_id: z.string().uuid(),
    world: z.enum(['personal', 'joint']).optional()
})

// Update schemas
export const goalUpdateSchema = goalSchema.partial().omit({ user_id: true })
export const budgetUpdateSchema = budgetSchema.partial().omit({ user_id: true })
export const debtUpdateSchema = debtSchema.partial().omit({ user_id: true })

// Validation helpers
export function validateGoal(data: unknown) {
    return goalSchema.safeParse(data)
}

export function validateBudget(data: unknown) {
    return budgetSchema.safeParse(data)
}

export function validateDebt(data: unknown) {
    return debtSchema.safeParse(data)
}

// Event/Project schema
export const eventSchema = z.object({
    name: z.string()
        .trim()
        .min(1, 'El nombre es requerido')
        .max(100, 'Nombre muy largo'),

    icon: z.string().optional().default('📅'),

    budget: z.number()
        .nonnegative('El presupuesto no puede ser negativo')
        .max(999999999, 'Monto demasiado grande')
        .optional()
        .nullable(),

    currency: z.string().optional().default('PEN'),

    start_date: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido')
        .optional()
        .nullable(),

    end_date: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido')
        .optional()
        .nullable(),

    user_id: z.string().uuid(),
    world: z.enum(['personal', 'joint']).optional().default('personal'),
    status: z.enum(['active', 'archived']).optional().default('active')
})

export function validateEvent(data: unknown) {
    return eventSchema.safeParse(data)
}

export function validateSubscription(data: unknown) {
    return subscriptionSchema.safeParse(data)
}

// Types
export type GoalInput = z.infer<typeof goalSchema>
export type BudgetInput = z.infer<typeof budgetSchema>
export type SubscriptionInput = z.infer<typeof subscriptionSchema>
export type DebtInput = z.infer<typeof debtSchema>
