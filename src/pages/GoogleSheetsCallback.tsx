import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { googleSheetsOAuthService } from '../services/googleSheetsOAuth'
import toast from 'react-hot-toast'

/**
 * Página de callback dedicada para OAuth de Google Sheets.
 *
 * Google redirige aquí después de que el usuario aprueba el acceso.
 * Esta URL NO la conoce Supabase, por lo que el SDK no intercepta el ?code=
 * ni redirige al dashboard.
 *
 * URL: /google-sheets/callback
 * Google Cloud Console debe tener esto en "URIs de redireccionamiento autorizados":
 *   - http://localhost:4321/google-sheets/callback
 *   - https://controla-t.vercel.app/google-sheets/callback
 */
export default function GoogleSheetsCallback() {
    const navigate = useNavigate()
    const processed = useRef(false)

    useEffect(() => {
        if (processed.current) return
        processed.current = true

        const params = new URLSearchParams(window.location.search)
        const code = params.get('code')
        const error = params.get('error')

        // Determinar a dónde regresar (guardado antes de iniciar OAuth)
        const returnUrl = sessionStorage.getItem('ct_oauth_return_url') || '/profile'
        sessionStorage.removeItem('ct_oauth_return_url')

        if (error || !code) {
            toast.error('No se pudo conectar con Google. Intenta de nuevo.')
            navigate(returnUrl, { replace: true })
            return
        }

        const toastId = toast.loading('Conectando con Google y creando tu hoja de cálculo...')

        googleSheetsOAuthService.exchangeCode(code)
            .then(() => {
                toast.success('¡Listo! Tu hoja oficial de ControlaT ha sido creada en tu Google Drive 🎉', { id: toastId })
                // Navegar de regreso a donde el usuario estaba (con tab=preferences para auto-abrir la pestaña)
                navigate(returnUrl + '?tab=preferences', { replace: true })
            })
            .catch((err: any) => {
                console.error('[GoogleSheetsCallback] Error:', err)
                toast.error(err?.message || 'No se pudo conectar con Google Sheets.', { id: toastId })
                navigate(returnUrl, { replace: true })
            })
    }, [navigate])

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950">
            <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                    <svg className="w-8 h-8 animate-spin text-emerald-400" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                </div>
                <p className="text-white font-semibold text-lg">Conectando con Google Sheets...</p>
                <p className="text-slate-400 text-sm">Esto tomará solo un momento</p>
            </div>
        </div>
    )
}
