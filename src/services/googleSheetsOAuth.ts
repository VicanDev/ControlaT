// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Servicio de Conexión Automática 1-Clic con Google Sheets
// ═══════════════════════════════════════════════════════════════════════

import { supabase } from './supabase'

const SUPABASE_PROJECT_URL = import.meta.env.VITE_SUPABASE_URL || 'https://iyynbbvlczbkbluwvycy.supabase.co'
const EDGE_URL = `${SUPABASE_PROJECT_URL}/functions/v1/google-sheets-oauth`

/**
 * URL de callback dedicada para Google OAuth.
 * Esta ruta NO la conoce Supabase, por lo que el SDK no intercepta el ?code=
 * ni redirige al dashboard automáticamente.
 *
 * Debe estar registrada en Google Cloud Console → Credenciales → URIs de redireccionamiento:
 *   - http://localhost:4321/google-sheets/callback
 *   - https://controla-t.vercel.app/google-sheets/callback
 */
const CALLBACK_PATH = '/google-sheets/callback'

export interface GoogleSheetsConnection {
    isConnected: boolean
    googleEmail: string | null
    spreadsheetId: string | null
    spreadsheetUrl: string | null
    isSyncing: boolean
    lastSyncedAt: string | null
}

export const googleSheetsOAuthService = {
    /**
     * Obtiene el estado de conexión actual del usuario.
     */
    async getStatus(): Promise<GoogleSheetsConnection> {
        try {
            const { data: { session } } = await supabase.auth.getSession()
            if (!session) return { isConnected: false, googleEmail: null, spreadsheetId: null, spreadsheetUrl: null, isSyncing: false, lastSyncedAt: null }

            const res = await fetch(`${EDGE_URL}?action=status`, {
                headers: { Authorization: `Bearer ${session.access_token}` }
            })
            if (!res.ok) {
                return { isConnected: false, googleEmail: null, spreadsheetId: null, spreadsheetUrl: null, isSyncing: false, lastSyncedAt: null }
            }
            const data = await res.json()
            return {
                isConnected: Boolean(data.is_connected),
                googleEmail: data.google_email,
                spreadsheetId: data.spreadsheet_id,
                spreadsheetUrl: data.spreadsheet_url,
                isSyncing: Boolean(data.is_syncing),
                lastSyncedAt: data.last_synced_at
            }
        } catch (err) {
            console.error('[GoogleSheetsOAuth] Error obteniendo estado:', err)
            return { isConnected: false, googleEmail: null, spreadsheetId: null, spreadsheetUrl: null, isSyncing: false, lastSyncedAt: null }
        }
    },

    /**
     * Inicia el flujo de autorización OAuth 2.0 con Google.
     * Guarda la ruta actual en sessionStorage para poder regresar
     * después del callback, y redirige al consentimiento de Google.
     */
    async startConnect(): Promise<void> {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) throw new Error('No hay sesión iniciada')

        // Usar la página de callback dedicada (evita que Supabase intercepte el ?code=)
        const redirectUri = `${window.location.origin}${CALLBACK_PATH}`

        const res = await fetch(`${EDGE_URL}?action=auth-url&redirect_uri=${encodeURIComponent(redirectUri)}`, {
            headers: { Authorization: `Bearer ${session.access_token}` }
        })

        if (!res.ok) {
            const err = await res.json()
            throw new Error(err.error || 'No se pudo generar la URL de Google')
        }

        const { url } = await res.json()
        if (url) {
            // Guardar ruta actual para regresar automáticamente (ej: /joint/profile o /profile)
            sessionStorage.setItem('ct_oauth_return_url', window.location.pathname)
            window.location.href = url
        }
    },

    /**
     * Canjea el código devuelto por Google por tokens y crea la hoja en su Google Drive.
     * Llamado desde la página de callback dedicada /google-sheets/callback.
     */
    async exchangeCode(code: string): Promise<{ spreadsheetUrl: string, googleEmail: string }> {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) throw new Error('No hay sesión iniciada')

        const redirectUri = `${window.location.origin}${CALLBACK_PATH}`

        const res = await fetch(`${EDGE_URL}?action=exchange`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${session.access_token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ code, redirect_uri: redirectUri })
        })

        const data = await res.json()
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Error al conectar con Google Sheets')
        }

        return {
            spreadsheetUrl: data.spreadsheet_url,
            googleEmail: data.google_email
        }
    },

    /**
     * Sincroniza todas las pestañas de la hoja inmediatamente.
     */
    async syncNow(): Promise<void> {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) throw new Error('No hay sesión iniciada')

        const res = await fetch(`${EDGE_URL}?action=sync-now`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${session.access_token}` }
        })

        const data = await res.json()
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Error al sincronizar hoja')
        }
    },

    /**
     * Desvincula la hoja y elimina los tokens.
     */
    async disconnect(): Promise<void> {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) return

        await fetch(`${EDGE_URL}?action=disconnect`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${session.access_token}` }
        })
    }
}
