export type CurrencyCode = 'PEN' | 'USD' | 'EUR' | 'MXN' | 'COP' | 'CLP' | 'ARS' | 'BOB' | 'DOP' | 'CRC' | 'GTQ' | 'HNL' | 'NIO' | 'PYG' | 'UYU' | 'BRL' | 'GBP' | 'CAD' | 'JPY' | 'CHF' | 'CNY' | 'AUD' | 'VES' | 'PAB';

export type TransactionType = 'income' | 'expense'

export interface Category {
    id: string
    created_at: string
    name: string
    type: TransactionType
    color: string
    icon: string
    user_id: string
    slug?: string | null
}

// ------------------------------------------------------------------
// Types
// ------------------------------------------------------------------

export interface Transaction {
    id: string
    created_at: string
    updated_at?: string // Added for audit
    description: string
    amount: number
    date: string
    type: TransactionType
    category_id: string | null
    event_id?: string | null
    user_id: string
    user_profile?: {
        full_name: string | null
        avatar_url: string | null
    }
    category?: Category
    // New fields for multi-currency
    currency?: CurrencyCode // Use the typed CurrencyCode
    exchange_rate?: number // 1.0 for PEN, others user defined
    // New fields for joint accounts
    created_by_user_id?: string
    shared_with?: string[]
    split_type?: 'none' | 'equal' | 'custom' | 'full'
    split_data?: Record<string, number>
    // New field for payment method
    // New field for payment method (deprecating simple 'cash' | 'card' in favor of account_id)
    payment_method?: 'cash' | 'card'

    // Account Linkage
    account_id?: string | null
    account?: Account

    // Tax Compliance
    document_type?: 'boleta' | 'factura' | 'recibo' | 'none'
    document_number?: string
    ruc?: string
    fiscal_social_reason?: string // Razón Social (for SUNAT)
    fiscal_emission_date?: string // Fecha de Emisión del Comprobante
    is_declared?: boolean
    document_url?: string
    installment_count?: number // Added for CC installments (v5.0)
    world?: 'personal' | 'joint' // ⛅ Mundo activo
    /** ID de la transacción original de la que esta es el espejo (transferencias internas).
     * Si está presente, esta transacción NO debe ser contada como gasto/ingreso real. */
    mirror_of?: string | null
}

export interface Account {
    id: string
    user_id: string
    name: string
    type: 'debit' | 'credit' | 'cash' | 'savings'
    currency: CurrencyCode // Use the typed CurrencyCode
    balance: number
    initial_balance: number
    credit_limit?: number // Only for credit cards
    cutoff_day?: number // 1-31
    payment_day?: number // 1-31
    color?: string
    icon?: string
    is_active: boolean
    is_default?: boolean // ⭐ Marca la cuenta predeterminada para WhatsApp y registros rápidos
    world: 'personal' | 'joint' // ⛅ Mundo activo
    is_shared?: boolean // 👥 Si es una cuenta mancomunada por el equipo
    created_at: string
}

export interface Budget {
    id: string
    created_at: string
    user_id: string
    category_id: string
    amount: number
    currency?: CurrencyCode
    month: string // ISO date string (YYYY-MM-01)
    world: 'personal' | 'joint' // ⛅ Mundo activo
    category?: Category
    // Virtual fields (calculated by service)
    spent?: number
    percentage?: number
}

export interface Subscription {
    id: string
    created_at: string
    user_id: string
    category_id: string
    description: string
    amount: number
    billing_day: number
    billing_month?: number | null
    active: boolean
    frequency?: 'monthly' | 'yearly'
    next_payment_date: string | null
    last_payment_date: string | null
    category?: Category
    currency?: CurrencyCode // Added for Multi-Currency
    world: 'personal' | 'joint'
    updated_at?: string // Added for repair and sync tracking
}

export interface Profile {
    id: string
    email: string
    is_premium: boolean
    is_admin?: boolean // Added for Admin Dashboard access
    plan_type: 'Prueba14' | 'Prueba30' | 'Premium' | 'Free' | 'ETERNO' | 'free' | 'monthly' | 'lifetime' // Legacy values kept for backwards compatibility
    subscription_tier?: 'basic' | 'pro' | 'controlatodo' | string
    subscription_source?: 'mercadopago' | 'lemon_squeezy' | 'admin_manual' | 'partner_shared' | 'trial' | 'free' | string | null
    subscription_end_date: string | null
    premium_until?: string | null
    created_at: string
    has_seen_tutorial?: boolean
    has_seen_onboarding?: boolean
    // Extended Profile
    full_name?: string
    currency?: CurrencyCode
    savings_goal?: number
    occupation?: string
    avatar_url?: string | null
    last_seen?: string
    // International Tax Settings
    country?: string
    tax_name?: string
    tax_rate?: number
    tax_id_label?: string
    // Referidos
    ref_code?: string | null
    // Modo Básico vs Experto
    is_expert_mode?: boolean
}
