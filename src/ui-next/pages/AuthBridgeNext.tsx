import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/services/supabase'
import { Loader2 } from 'lucide-react'

/**
 * AuthBridgeNext
 * Componente "puente" para heredar sesiones entre la App y el navegador web.
 * Se activa mediante la URL: /auth/bridge#at=ACCESS_TOKEN&rt=REFRESH_TOKEN&target=PATH
 */
export default function AuthBridgeNext() {
    const navigate = useNavigate()
    const [status, setStatus] = useState<'loading' | 'error'>('loading')

    useEffect(() => {
        const handleBridge = async () => {
            try {
                // Leer tokens del hash (más seguro que query params)
                const hash = window.location.hash.substring(1)
                const params = new URLSearchParams(hash)
                
                const accessToken = params.get('at')
                const refreshToken = params.get('rt')
                const target = params.get('target') || '/premium'

                if (!accessToken || !refreshToken) {
                    console.warn('[AuthBridge] Missing tokens in hash')
                    navigate('/login', { replace: true })
                    return
                }

                // Inyectar sesión en el cliente Supabase del navegador
                const { error } = await supabase.auth.setSession({
                    access_token: accessToken,
                    refresh_token: refreshToken
                })

                if (error) {
                    throw error
                }

                // Limpiar la URL y redirigir al destino final
                console.log('[AuthBridge] Session inherited successfully, redirecting to:', target)

                // Al entrar vía bridge, limpiamos cache de plataforma para re-detectar en web.
                try {
                    localStorage.removeItem('controlat_platform_v1')
                } catch (e) { /* ignore */ }

                navigate(target, { replace: true })
            } catch (err) {
                console.error('[AuthBridge] Error inheriting session:', err)
                setStatus('error')
                // Opcional: Redirigir a login tras 3 segundos si falla
                setTimeout(() => navigate('/login', { replace: true }), 3000)
            }
        }

        handleBridge()
    }, [navigate])

    if (status === 'error') {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-slate-950 p-6 text-center">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
                    <span className="text-2xl font-bold text-red-600">!</span>
                </div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Error de autenticación</h1>
                <p className="text-gray-500 dark:text-gray-400">No pudimos conectar tu sesión. Redirigiendo al inicio...</p>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-slate-950">
            <Loader2 className="h-10 w-10 animate-spin text-primary-600 mb-4" />
            <h1 className="text-lg font-medium text-gray-900 dark:text-white animate-pulse">
                Conectando con ControlaT Web...
            </h1>
        </div>
    )
}
