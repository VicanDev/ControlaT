/**
 * Security Logging Service
 * OWASP A09: Security Logging and Monitoring Failures
 * 
 * Logs critical security events to the database for audit trails.
 * - Login attempts (success/failure)
 * - Password changes
 * - Account modifications
 * - Suspicious activities
 */

import { supabase } from './supabase'
import { withRetry } from '../utils/supabaseRetry'

export type SecurityEventType =
    | 'login_success'
    | 'login_failure'
    | 'login_locked'
    | 'password_change'
    | 'password_reset_requested'
    | 'password_reset_completed'
    | 'account_deleted'
    | 'suspicious_activity'
    | 'token_refresh'
    | 'session_expired'

export type SecuritySeverity = 'low' | 'medium' | 'high' | 'critical'

interface SecurityEventData {
    eventType: SecurityEventType
    severity?: SecuritySeverity
    userId?: string
    metadata?: Record<string, any>
}

class SecurityLogger {
    /**
     * Log a security event (async, non-blocking)
     */
    async logEvent({
        eventType,
        severity = 'low',
        userId,
        metadata = {}
    }: SecurityEventData): Promise<void> {
        try {
            // Get user agent
            const userAgent = navigator.userAgent

            const { error } = await withRetry(async () => {
                const r = await supabase.from('security_events').insert({
                    user_id: userId || null,
                    event_type: eventType,
                    severity,
                    user_agent: userAgent,
                    metadata: {
                        ...metadata,
                        timestamp: new Date().toISOString(),
                        url: window.location.href
                    }
                })
                if (r.error) throw r.error
                return r
            })

            if (error) {
                // Fallback to console if DB insert fails
                console.warn('[Security Event Failed]', eventType, error)
            }
        } catch (err) {
            // Silent fail - don't break app for logging
            console.error('[Security Logger Error]', err)
        }
    }

    /**
     * Log successful login
     */
    async logLoginSuccess(userId: string) {
        return this.logEvent({
            eventType: 'login_success',
            severity: 'low',
            userId
        })
    }

    /**
     * Log failed login attempt
     */
    async logLoginFailure(email: string, reason?: string) {
        return this.logEvent({
            eventType: 'login_failure',
            severity: 'medium',
            metadata: { email, reason }
        })
    }

    /**
     * Log password change
     */
    async logPasswordChange(userId: string) {
        return this.logEvent({
            eventType: 'password_change',
            severity: 'high',
            userId
        })
    }

    /**
     * Log password reset request
     */
    async logPasswordResetRequest(email: string) {
        return this.logEvent({
            eventType: 'password_reset_requested',
            severity: 'medium',
            metadata: { email }
        })
    }

    /**
     * Log password reset completion
     */
    async logPasswordResetComplete(userId: string) {
        return this.logEvent({
            eventType: 'password_reset_completed',
            severity: 'high',
            userId
        })
    }

    /**
     * Log suspicious activity
     */
    async logSuspiciousActivity(description: string, userId?: string) {
        return this.logEvent({
            eventType: 'suspicious_activity',
            severity: 'critical',
            userId,
            metadata: { description }
        })
    }

    /**
     * Get user's security event history
     */
    async getUserEvents(userId: string, limit = 50) {
        const { data, error } = await supabase
            .from('security_events')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(limit)

        if (error) throw error
        return data
    }
}

// Export singleton instance
export const securityLogger = new SecurityLogger()
