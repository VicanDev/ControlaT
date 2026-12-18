export type DebtType = 'payable' | 'receivable'
export type DebtStatus = 'active' | 'paid' | 'pending'
export type InterestType = 'none' | 'simple' | 'compound'

export interface Debt {
    id: string
    user_id: string
    person: string
    amount: number // Virtual field for frontend
    paid_amount: number
    type: DebtType
    status: DebtStatus
    due_date?: string | null
    notes?: string | null
    created_at: string
    paid_at?: string | null

    // Transaction linking
    linked_transaction_id?: string | null

    // Interest features
    interest_rate?: number // Annual percentage
    interest_type?: InterestType

    // ML predictions
    predicted_payment_date?: string | null
    prediction_confidence?: number // 0-100

    // Contact trust
    contact_trust_score?: number // 0-100

    // Reminder tracking
    last_reminder_sent_at?: string | null
    reminder_count?: number

    //Auto-transaction flag
    auto_create_transaction?: boolean

    // Currency support
    currency: string
    exchange_rate: number

    // Purpose & Account integration
    purpose?: string | null
    account_id?: string | null
    is_bank_debt?: boolean // NUEVO: Identifica deudas bancarias automáticas

    // Temporal & Installment evolution
    start_date?: string | null
    installment_count?: number
    installment_frequency?: 'weekly' | 'biweekly' | 'monthly' | 'yearly'

    // Legacy fields for old schema (required for production)
    total_amount: number
    description: string

    // Mundos: Independencia de datos
    world: 'personal' | 'joint'
}
