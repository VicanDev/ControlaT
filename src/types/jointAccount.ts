// =====================================================
// CONTROLAT - TIPOS TYPESCRIPT
// Types para Cuenta Mancomunada
// =====================================================

export type AccountRole = 'owner' | 'co-owner' | 'editor' | 'viewer'

export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'

export type MemberStatus = 'active' | 'suspended' | 'removed'

// =====================================================
// ACCOUNT MEMBER
// =====================================================

export interface AccountMemberPermissions {
    can_add: boolean
    can_edit: boolean
    can_delete: boolean
    can_invite: boolean
}

export interface AccountMember {
    id: string
    account_owner_id: string
    member_user_id: string
    role: AccountRole
    permissions: AccountMemberPermissions
    joined_at: string
    invited_by: string | null
    status: MemberStatus

    // Relaciones (populated via JOIN)
    member_profile?: {
        id: string
        email: string
        full_name: string | null
        avatar_url: string | null
    }
    owner_profile?: {
        id: string
        email: string
        full_name: string | null
    }
}

export interface CreateAccountMemberInput {
    account_owner_id: string
    member_user_id: string
    role: AccountRole
    permissions?: Partial<AccountMemberPermissions>
    invited_by?: string
}

// =====================================================
// INVITATION
// =====================================================

export interface Invitation {
    id: string
    inviter_id: string
    invitee_email: string
    token: string
    role: AccountRole
    expires_at: string
    status: InvitationStatus
    created_at: string
    accepted_at: string | null
    metadata: Record<string, any>

    // Relaciones
    inviter_profile?: {
        id: string
        email: string
        full_name: string | null
        avatar_url: string | null
    }
}

export interface CreateInvitationInput {
    invitee_email: string
    role: AccountRole
    expires_in_days?: number // Default: 7
}

export interface AcceptInvitationInput {
    token: string
}

// =====================================================
// TRANSACTION COMMENT
// =====================================================

export interface TransactionComment {
    id: string
    transaction_id: string
    user_id: string
    comment: string
    created_at: string
    edited_at: string | null

    // Relaciones
    user_profile?: {
        id: string
        email: string
        full_name: string | null
        avatar_url: string | null
    }
}

export interface CreateCommentInput {
    transaction_id: string
    comment: string
}

// =====================================================
// ACTIVITY LOG
// =====================================================

export type ActivityAction =
    | 'created'
    | 'updated'
    | 'deleted'
    | 'invited'
    | 'accepted'
    | 'rejected'
    | 'removed'

export type ResourceType =
    | 'transaction'
    | 'subscription'
    | 'debt'
    | 'budget'
    | 'member'
    | 'invitation'

export interface ActivityLog {
    id: string
    account_id: string
    user_id: string
    action: ActivityAction
    resource_type: ResourceType | null
    resource_id: string | null
    metadata: Record<string, any>
    ip_address: string | null
    user_agent: string | null
    created_at: string

    // Relaciones
    user_profile?: {
        id: string
        email: string
        full_name: string | null
    }
}

// =====================================================
// AI INSIGHTS
// =====================================================

export type InsightSource = 'gemini' | 'local-ml' | 'basic'

export interface AIInsight {
    id: string
    user_id: string
    insight: string
    source: InsightSource
    quality: number // 0-100
    generated_at: string
    expires_at: string
    metadata: Record<string, any>
}

export interface GenerateInsightInput {
    user_id: string
    force_refresh?: boolean // Ignorar cache
}

// =====================================================
// SHARED TRANSACTION (Extended)
// =====================================================

export type SplitType = 'full' | 'equal' | 'custom' | 'none'

export interface SplitData {
    [user_id: string]: number // amount per user
}

// Extender tipo Transaction existente
export interface SharedTransactionFields {
    created_by_user_id?: string
    shared_with?: string[]
    split_type?: SplitType
    split_data?: SplitData
}

// =====================================================
// UTILITY TYPES
// =====================================================

export interface PaginationParams {
    page?: number
    limit?: number
}

export interface PaginatedResponse<T> {
    data: T[]
    total: number
    page: number
    limit: number
    hasMore: boolean
}

export interface ApiResponse<T> {
    data: T | null
    error: string | null
    success: boolean
}

// =====================================================
// CONSTANTS
// =====================================================

export const ROLE_PERMISSIONS: Record<AccountRole, AccountMemberPermissions> = {
    owner: {
        can_add: true,
        can_edit: true,
        can_delete: true,
        can_invite: true
    },
    'co-owner': {
        can_add: true,
        can_edit: true,
        can_delete: true,
        can_invite: true
    },
    editor: {
        can_add: true,
        can_edit: true,
        can_delete: false,
        can_invite: false
    },
    viewer: {
        can_add: false,
        can_edit: false,
        can_delete: false,
        can_invite: false
    }
}

export const ROLE_LABELS: Record<AccountRole, string> = {
    owner: 'Dueño',
    'co-owner': 'Co-dueño',
    editor: 'Editor',
    viewer: 'Visualizador'
}

export const INVITATION_EXPIRY_DAYS = 7

// =====================================================
// SHARED BANK ACCOUNTS (Cuentas Bancarias Compartidas)
// =====================================================

export interface AccountOwner {
    id: string
    account_id: string
    user_id: string
    role: 'owner' | 'co-owner'
    added_at: string
    added_by: string | null
    status: 'active' | 'removed'

    // Relaciones
    user_profile?: {
        id: string
        email: string
        full_name: string | null
        avatar_url: string | null
    }
}

export interface SharedAccount {
    id: string
    name: string
    type: string
    bank_name: string | null
    balance: number
    currency: string
    is_shared: true
    user_id: string // Creador original
    created_at: string
    updated_at: string | null
    color?: string
    icon?: string

    // Propietarios de la cuenta
    owners: AccountOwner[]
}

export interface CreateSharedAccountInput {
    account_name: string
    account_type: string
    bank_name?: string
    initial_balance: number
    currency: string
    co_owner_user_id: string // El otro usuario mancomunado (máximo 2 total)
}

