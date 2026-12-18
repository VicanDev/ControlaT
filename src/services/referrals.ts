import { supabase } from './supabase'

export type ReferralStatus = 'pending' | 'qualified' | 'rejected'

export interface Referral {
    id: string
    referrer_id: string
    referred_user_id: string
    channel: 'web' | 'android' | 'ios'
    status: ReferralStatus
    created_at: string
    qualified_at: string | null
    meta: Record<string, any> | null
    profiles?: {
        full_name: string | null
        email: string | null
    }
}

export interface ReferralSummary {
    total: number
    qualified: number
    has_claimed?: boolean
    claimed_at?: string | null
}

export type ClaimReferralRewardResult = {
    claimed_tiers: number[]
    months_added: number
    new_subscription_end?: string
    message?: string
}

function detectChannel(): 'web' | 'android' | 'ios' {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : ''
    if (/android/.test(ua)) return 'android'
    if (/iphone|ipad|ipod/.test(ua)) return 'ios'
    return 'web'
}

export const referralService = {
    async getSummary(referrerId: string): Promise<ReferralSummary> {
        const [referralsRes, claimsRes] = await Promise.all([
            supabase
                .from('referrals')
                .select('status', { count: 'exact', head: false })
                .eq('referrer_id', referrerId),
            supabase
                .from('referral_reward_claims')
                .select('user_id, claimed_at')
                .eq('user_id', referrerId)
                .order('claimed_at', { ascending: false })
                .limit(1)
        ])

        const has_claimed = Boolean(claimsRes.data && claimsRes.data.length > 0)
        const claimed_at = claimsRes.data?.[0]?.claimed_at || null

        if (referralsRes.error) {
            console.error('[referralService.getSummary] error', referralsRes.error)
            return { total: 0, qualified: 0, has_claimed, claimed_at }
        }

        const total = referralsRes.data?.length ?? 0
        const qualified = referralsRes.data?.filter(r => r.status === 'qualified').length ?? 0
        return { total, qualified, has_claimed, claimed_at }
    },

    /**
     * Registra un referido al completar el registro (desde /register?ref=CODE).
     * El servidor resuelve el código sin exponer perfiles de otros usuarios.
     */
    async registerReferral(refCode: string, referredUserId: string, channel?: 'web' | 'android' | 'ios'): Promise<void> {
        const code = (refCode || '').trim().toLowerCase()
        if (!code || !referredUserId) return

        const { data: session } = await supabase.auth.getSession()
        if (session.session?.user.id !== referredUserId) throw new Error('Se requiere la sesión del usuario referido')
        const { error } = await supabase.rpc('register_referral', {
            p_code: code,
            p_channel: channel ?? detectChannel(),
        })
        if (error) throw error
    },

    /**
     * Reclama premios de referidos (RPC claim_referral_reward).
     */
    async claimReferralReward(userId: string): Promise<ClaimReferralRewardResult> {
        const { data, error } = await supabase.rpc('claim_referral_reward', { p_user_id: userId })
        if (error) throw error
        return (data as ClaimReferralRewardResult) ?? { claimed_tiers: [], months_added: 0 }
    },
}

