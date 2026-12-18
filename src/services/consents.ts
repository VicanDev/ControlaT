import { supabase } from './supabase'
import { getUserLocale } from '../utils/locale'
import { todayLocal } from '../utils/dateParser'

export interface Consent {
    id: string
    user_id: string
    terms_accepted: boolean
    privacy_accepted: boolean
    cookies_accepted: boolean
    marketing_accepted: boolean
    terms_version: string
    privacy_version: string
    disclaimer_version: string | null
    ip_address: string | null
    user_agent: string | null
    consent_timestamp: string
    updated_at: string
    revoked_at: string | null
    revocation_reason: string | null
}

export interface ConsentWithUser extends Consent {
    user_email?: string
}

const CURRENT_TERMS_VERSION = '1.0'
const CURRENT_PRIVACY_VERSION = '1.0'
const CURRENT_DISCLAIMER_VERSION = '1.0'

/**
 * Get user's IP address (best effort)
 */
async function getUserIP(): Promise<string | null> {
    try {
        const response = await fetch('https://api.ipify.org?format=json')
        const data = await response.json()
        return data.ip || null
    } catch (error) {
        console.error('Failed to get IP:', error)
        return null
    }
}

/**
 * Log user consent when registering or updating preferences
 */
export async function logConsent(params: {
    userId: string
    termsAccepted: boolean
    privacyAccepted: boolean
    cookiesAccepted?: boolean
    marketingAccepted?: boolean
}): Promise<{ success: boolean; error?: string }> {
    try {
        const ipAddress = await getUserIP()
        const userAgent = navigator.userAgent

        const { error } = await supabase.from('consents').insert({
            user_id: params.userId,
            terms_accepted: params.termsAccepted,
            privacy_accepted: params.privacyAccepted,
            cookies_accepted: params.cookiesAccepted || false,
            marketing_accepted: params.marketingAccepted || false,
            terms_version: CURRENT_TERMS_VERSION,
            privacy_version: CURRENT_PRIVACY_VERSION,
            disclaimer_version: CURRENT_DISCLAIMER_VERSION,
            ip_address: ipAddress,
            user_agent: userAgent,
            consent_timestamp: new Date().toISOString()
        })

        if (error) {
            console.error('Error logging consent:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (error: any) {
        console.error('Error logging consent:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Get all consents (admin only)
 */
export async function getAllConsents(): Promise<ConsentWithUser[]> {
    try {
        const { data: consents, error } = await supabase
            .from('consents')
            .select('*')
            .order('consent_timestamp', { ascending: false })

        if (error) throw error

        // Get user emails
        const userIds = [...new Set(consents?.map(c => c.user_id) || [])]
        const { data: users } = await supabase
            .from('profiles')
            .select('id, email')
            .in('id', userIds)

        const userMap = new Map(users?.map(u => [u.id, u.email]) || [])

        return (consents || []).map(consent => ({
            ...consent,
            user_email: userMap.get(consent.user_id) || 'Email no disponible'
        }))
    } catch (error) {
        console.error('Error fetching consents:', error)
        return []
    }
}

/**
 * Get consent for specific user
 */
export async function getUserConsent(userId: string): Promise<Consent | null> {
    try {
        const { data, error } = await supabase
            .from('consents')
            .select('*')
            .eq('user_id', userId)
            .order('consent_timestamp', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (error) throw error
        return data
    } catch (error) {
        console.error('Error fetching user consent:', error)
        return null
    }
}

/**
 * Revoke consent (GDPR right to withdraw)
 */
export async function revokeConsent(
    userId: string,
    reason: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const { error } = await supabase
            .from('consents')
            .update({
                revoked_at: new Date().toISOString(),
                revocation_reason: reason
            })
            .eq('user_id', userId)
            .is('revoked_at', null)

        if (error) throw error
        return { success: true }
    } catch (error: any) {
        return { success: false, error: error.message }
    }
}

/**
 * Update user consent preferences
 */
export async function updateConsent(
    userId: string,
    prefs: {
        cookiesAccepted?: boolean
        marketingAccepted?: boolean
    }
): Promise<{ success: boolean; error?: string }> {
    try {
        // Find active consent
        const { data: existing, error: fetchError } = await supabase
            .from('consents')
            .select('id')
            .eq('user_id', userId)
            .is('revoked_at', null)
            .order('consent_timestamp', { ascending: false })
            .limit(1)
            .single()

        if (fetchError || !existing) throw new Error('No active consent found')

        // Update it
        const { error } = await supabase
            .from('consents')
            .update({
                cookies_accepted: prefs.cookiesAccepted,
                marketing_accepted: prefs.marketingAccepted,
                updated_at: new Date().toISOString()
            })
            .eq('id', existing.id)

        if (error) throw error
        return { success: true }
    } catch (error: any) {
        console.error('Error updating consent:', error)
        return { success: false, error: error.message }
    }
}

/**
 * Export consents to CSV
 */
export function exportConsentsToCSV(consents: ConsentWithUser[]): void {
    const headers = [
        'ID',
        'Email Usuario',
        'Términos Aceptados',
        'Privacidad Aceptada',
        'Cookies Aceptadas',
        'Marketing Aceptado',
        'Versión T&C',
        'Versión Privacidad',
        'Versión Disclaimer',
        'IP',
        'Navegador',
        'Fecha Consentimiento',
        'Revocado',
        'Razón Revocación'
    ]

    const rows = consents.map(c => [
        c.id,
        c.user_email || '',
        c.terms_accepted ? 'Sí' : 'No',
        c.privacy_accepted ? 'Sí' : 'No',
        c.cookies_accepted ? 'Sí' : 'No',
        c.marketing_accepted ? 'Sí' : 'No',
        c.terms_version,
        c.privacy_version,
        c.disclaimer_version || '',
        c.ip_address || '',
        c.user_agent || '',
        new Date(c.consent_timestamp).toLocaleString(getUserLocale()),
        c.revoked_at ? 'Sí' : 'No',
        c.revocation_reason || ''
    ])

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.setAttribute('href', url)
    link.setAttribute('download', `consentimientos_${todayLocal()}.csv`)
    link.style.visibility = 'hidden'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
}

export const consentService = {
    logConsent,
    getAllConsents,
    getUserConsent,
    updateConsent,
    revokeConsent,
    exportConsentsToCSV,
    CURRENT_TERMS_VERSION,
    CURRENT_PRIVACY_VERSION,
    CURRENT_DISCLAIMER_VERSION
}
