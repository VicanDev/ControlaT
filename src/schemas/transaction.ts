/**
 * Transaction Validation Schemas
 * OWASP A03: Injection Prevention
 */

import { z } from 'zod'

// Transaction creation schema
export const transactionSchema = z.object({
    id: z.string().uuid('ID de transacción inválido').optional(),
    description: z.string()
        .trim()
        .min(1, 'La descripción es requerida')
        .max(200, 'Descripción muy larga (máx 200 caracteres)'),

    amount: z.number()
        .positive('El monto debe ser mayor a 0')
        .max(999999999, 'Monto demasiado grande'),

    date: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)'),

    type: z.enum(['income', 'expense'], {
        message: 'Tipo debe ser income o expense'
    }),

    category_id: z.string().uuid('ID de categoría inválido').nullable().optional(),

    user_id: z.string().uuid('ID de usuario inválido'),

    // Optional fields for multi-currency support
    currency: z.string().length(3).optional(),
    exchange_rate: z.number().positive().optional(),

    // Trazabilidad y Metadatos (Restaurado)
    account_id: z.string().uuid('ID de cuenta inválido').nullable().optional(),
    event_id: z.string().uuid('ID de evento inválido').nullable().optional(),

    // Campos Tributarios (SUNAT)
    ruc: z.string().max(11, 'RUC debe tener máximo 11 caracteres').nullable().optional(),
    document_type: z.enum(['boleta', 'factura', 'recibo', 'none']).nullable().optional(),
    document_number: z.string().nullable().optional(),
    fiscal_social_reason: z.string().max(200, 'Razón social muy larga').nullable().optional(),
    fiscal_emission_date: z.string().nullable().optional(),
    is_declared: z.boolean().optional(),
    document_url: z.string().url('URL de documento inválida').nullable().optional(),

    // Payment Method (Legacy support)
    payment_method: z.enum(['cash', 'card']).optional(),

    // Installments (v5.0)
    installment_count: z.number().int().min(1).optional().default(1),

    // World Architecture (v6.0)
    world: z.enum(['personal', 'joint']).optional().default('personal')
})

// Transaction update schema (partial)
export const transactionUpdateSchema = transactionSchema.partial()

// Validation helpers
export function validateTransaction(data: unknown) {
    return transactionSchema.safeParse(data)
}

export function validateTransactionUpdate(data: unknown) {
    return transactionUpdateSchema.safeParse(data)
}

// Types inferred from schemas
export type TransactionInput = z.infer<typeof transactionSchema>
export type TransactionUpdateInput = z.infer<typeof transactionUpdateSchema>
